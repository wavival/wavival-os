import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const redirect = vi.fn((to: string) => {
  throw new Error(`REDIRECT ${to}`);
});
vi.mock('next/navigation', () => ({ redirect: (to: string) => redirect(to), notFound: vi.fn() }));
const revalidatePath = vi.fn();
vi.mock('next/cache', () => ({ revalidatePath: (path: string) => revalidatePath(path) }));

let admin = true;
vi.mock('@/lib/auth/session', () => ({ isAdmin: async () => admin }));

const officialTrm = vi.fn<(day: string) => Promise<number>>().mockResolvedValue(4000);
vi.mock('@/lib/crm/trm', () => ({
  officialTrm: (day: string) => officialTrm(day),
  colombiaToday: () => '2026-12-09',
}));

type Call = { table: string; method: string; args: unknown[] };
let calls: Call[] = [];
let results: Record<string, { data: unknown; error: unknown }> = {};

/** A chainable stand-in for supabase-js: records every call, awaits to the table's result. */
function table(name: string) {
  const builder: Record<string, unknown> = {};
  const chain = new Proxy(builder, {
    get(_target, method: string) {
      if (method === 'then') {
        const result = results[name] ?? { data: null, error: null };
        return (resolve: (value: unknown) => void) => resolve(result);
      }
      return (...args: unknown[]) => {
        calls.push({ table: name, method, args });
        return chain;
      };
    },
  });
  return chain;
}
vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(async () => ({ schema: () => ({ from: (name: string) => table(name) }) })),
}));

const actions = await import('@/lib/crm/actions');

const ID = '3f2b6c4e-1d0a-4b8e-9c7f-2a5d6e8f0b1c';
const form = (values: Record<string, string | string[]>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) {
    for (const item of [value].flat()) data.append(key, item);
  }
  return data;
};
const writes = (method: string) => calls.filter((c) => c.method === method);

beforeEach(() => {
  admin = true;
  calls = [];
  results = {};
  redirect.mockClear();
  revalidatePath.mockClear();
  officialTrm.mockReset().mockResolvedValue(4000);
});

describe('crm actions', () => {
  it('refuses everything without the owner with both factors', async () => {
    admin = false;
    expect(await actions.moveState({}, form({ id: ID, state: 'warming' }))).toEqual({
      error: 'Tu sesión terminó. Vuelve a entrar.',
    });
    expect(calls).toEqual([]);
  });

  it('answers field errors without touching the database', async () => {
    const state = await actions.updateCreator({}, form({ id: ID, name: '' }));
    expect(state.fieldErrors).toHaveProperty('name');
    expect(calls).toEqual([]);
  });

  it('creates a creator and opens its page', async () => {
    results.creators = { data: { id: ID }, error: null };
    await expect(actions.createCreator({}, form({ name: 'Ana' }))).rejects.toThrow(
      `REDIRECT /prospectos/${ID}`,
    );
    expect(writes('insert')[0]).toMatchObject({
      table: 'creators',
      args: [expect.objectContaining({ name: 'Ana' })],
    });
  });

  it('reports a generic error when the database fails', async () => {
    results.creators = { data: null, error: { message: 'boom' } };
    const state = await actions.moveState({}, form({ id: ID, state: 'warming' }));
    expect(state.error).toMatch(/No pudimos guardar/);
    expect(JSON.stringify(state)).not.toContain('boom');
  });

  it('records a touch and leaves the board move to the database', async () => {
    const state = await actions.addContact(
      {},
      form({ creator_id: ID, channel: 'email', direction: 'outbound', summary: 'Hola' }),
    );
    expect(state).toEqual({ ok: true, message: 'Contacto registrado.' });
    expect(writes('insert')[0]).toMatchObject({
      table: 'contacts',
      args: [expect.objectContaining({ creator_id: ID, direction: 'outbound' })],
    });
    expect(writes('update')).toEqual([]);
    expect(revalidatePath).toHaveBeenCalledWith('/hoy');
  });

  it('lets a date given with the touch override the scheduled follow-up', async () => {
    await actions.addContact(
      {},
      form({
        creator_id: ID,
        channel: 'email',
        direction: 'outbound',
        summary: 'Hola',
        next_follow_up_at: '2026-12-12',
      }),
    );
    const update = writes('update').find((c) => c.table === 'creators');
    expect(update?.args[0]).toEqual({ next_follow_up_at: '2026-12-12T14:00:00.000Z' });
  });

  it('moves a creator on the board with its next step', async () => {
    const state = await actions.moveState(
      {},
      form({ id: ID, state: 'warming', next_step: 'Comentar sus dos últimos posts' }),
    );
    expect(state).toEqual({ ok: true, message: 'Estado actualizado.' });
    expect(writes('update')[0]?.args[0]).toEqual({
      state: 'warming',
      next_step: 'Comentar sus dos últimos posts',
      next_follow_up_at: null,
    });
  });

  it('stamps the sending time on a demo marked as sent', async () => {
    await actions.addDemo(
      {},
      form({ creator_id: ID, url: 'https://demo.wavival.dev/ana', status: 'sent' }),
    );
    expect(writes('insert')[0]).toMatchObject({
      table: 'demos',
      args: [expect.objectContaining({ status: 'sent', sent_at: expect.any(String) })],
    });
  });

  it('reports how many creators the day-14 rule discarded', async () => {
    calls = [];
    const rpc = vi.fn(async () => ({ data: 2, error: null }));
    const { createClient } = await import('@/lib/supabase/server');
    vi.mocked(createClient).mockResolvedValueOnce({
      schema: () => ({ from: (name: string) => table(name), rpc }),
    } as never);
    const state = await actions.closeStaleSequences();
    expect(rpc).toHaveBeenCalledWith('discard_unanswered');
    expect(state.message).toBe('2 prospectos descartados por llegar al día 14 sin respuesta.');
  });

  it('freezes the official trm of the day on an amount', async () => {
    await actions.addRevenue(
      {},
      form({
        collaboration_id: ID,
        kind: 'gross_sales',
        occurred_on: '2026-12-01',
        amount: '250',
        currency: 'USD',
      }),
    );
    expect(officialTrm).toHaveBeenCalledWith('2026-12-01');
    expect(writes('insert')[0]?.args[0]).toMatchObject({ amount: 250, currency: 'USD', trm: 4000 });
  });

  it('saves nothing when the trm is unavailable', async () => {
    officialTrm.mockRejectedValue(new Error('down'));
    const state = await actions.addRevenue(
      {},
      form({
        collaboration_id: ID,
        kind: 'expense',
        occurred_on: '2026-12-01',
        amount: '5',
        currency: 'COP',
      }),
    );
    expect(state.error).toMatch(/TRM oficial/);
    expect(writes('insert')).toEqual([]);
  });

  it('freezes today trm only on a proposal with a fixed fee', async () => {
    await actions.addProposal(
      {},
      form({
        creator_id: ID,
        model: 'revenue_share',
        revenue_share_percent: '30',
        status: 'draft',
      }),
    );
    expect(officialTrm).not.toHaveBeenCalled();
    await actions.addProposal(
      {},
      form({
        creator_id: ID,
        model: 'fixed_fee',
        fixed_fee: '900',
        currency: 'USD',
        status: 'sent',
      }),
    );
    expect(officialTrm).toHaveBeenCalledWith('2026-12-09');
    expect(writes('insert')[1]?.args[0]).toMatchObject({ trm: 4000, sent_at: expect.any(String) });
  });

  it('turns an accepted proposal into a partner and a collaboration', async () => {
    results.proposals = { data: { id: 'p1', creator_id: ID }, error: null };
    const state = await actions.decideProposal({}, form({ id: 'p1', decision: 'accepted' }));
    expect(state.message).toBe('Colaboración creada.');
    expect(writes('update').find((c) => c.table === 'creators')?.args[0]).toEqual({
      state: 'partner',
    });
    expect(writes('insert').find((c) => c.table === 'collaborations')?.args[0]).toEqual({
      creator_id: ID,
      proposal_id: 'p1',
    });
  });

  it('replaces the subniches and rejects a fourth', async () => {
    expect(
      (await actions.setNiches({}, form({ creator_id: ID, niches: ['a', 'b', 'c', 'd'] }))).error,
    ).toMatch(/máximo 3/);
    results.niches = { data: [{ id: 'n1' }], error: null };
    await actions.setNiches({}, form({ creator_id: ID, niches: ['fitness'] }));
    expect(writes('upsert')[0]?.args[0]).toEqual([{ name: 'fitness' }]);
    expect(writes('delete')[0]?.table).toBe('creator_niches');
    expect(writes('insert')[0]?.args[0]).toEqual([{ creator_id: ID, niche_id: 'n1' }]);
  });

  it('requires the creator of a machine whose face is a creator', async () => {
    const state = await actions.createMachine({}, form({ name: 'Máquina Ana', face: 'creator' }));
    expect(state.fieldErrors).toEqual({
      creator_id: 'Una máquina con cara de creador necesita el creador.',
    });
    expect(calls).toEqual([]);
    results.machines = { data: { id: 'm1' }, error: null };
    await expect(
      actions.createMachine({}, form({ name: 'Mi máquina', face: 'self' })),
    ).rejects.toThrow('REDIRECT /maquinas/m1');
    expect(writes('insert')[0]?.args[0]).toMatchObject({ face: 'self', creator_id: null });
  });

  it('updates a step of a machine only within that machine', async () => {
    const state = await actions.updateMachineStep(
      {},
      form({
        id: ID,
        machine_id: ID,
        status: 'done',
        deliverable_url: 'https://docs.google.com/document/d/abc',
      }),
    );
    expect(state).toEqual({ ok: true, message: 'Paso actualizado.' });
    expect(writes('update')[0]?.args[0]).toEqual({
      status: 'done',
      deliverable_url: 'https://docs.google.com/document/d/abc',
      notes: null,
    });
    expect(calls.filter((c) => c.method === 'eq').map((c) => c.args)).toEqual([
      ['id', ID],
      ['machine_id', ID],
    ]);
  });

  it('rejects a launch that ends before it starts', async () => {
    const state = await actions.addLaunch(
      {},
      form({
        collaboration_id: ID,
        name: 'Lanzamiento',
        phase: 'offer',
        status: 'planned',
        starts_on: '2026-12-10',
        ends_on: '2026-12-01',
      }),
    );
    expect(state.fieldErrors).toEqual({ ends_on: 'Termina antes de empezar.' });
  });
});
