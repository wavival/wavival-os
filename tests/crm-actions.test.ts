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
  createClient: async () => ({ schema: () => ({ from: (name: string) => table(name) }) }),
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
    expect(await actions.moveStage({}, form({ id: ID, stage: 'follow_up' }))).toEqual({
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
    const state = await actions.moveStage({}, form({ id: ID, stage: 'follow_up' }));
    expect(state.error).toMatch(/No pudimos guardar/);
    expect(JSON.stringify(state)).not.toContain('boom');
  });

  it('moves an early prospect to first contact on an outbound message', async () => {
    results.creators = { data: { stage: 'prospecting', status: 'open' }, error: null };
    const state = await actions.addContact(
      {},
      form({
        creator_id: ID,
        channel: 'email',
        direction: 'outbound',
        summary: 'Hola',
        next_follow_up_at: '2026-12-12',
      }),
    );
    expect(state).toEqual({ ok: true, message: 'Contacto registrado.' });
    const update = writes('update').find((c) => c.table === 'creators');
    expect(update?.args[0]).toEqual({
      stage: 'first_contact',
      next_follow_up_at: '2026-12-12T14:00:00.000Z',
    });
    expect(revalidatePath).toHaveBeenCalledWith('/seguimientos');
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

  it('turns an accepted proposal into a won creator and a collaboration', async () => {
    results.proposals = { data: { id: 'p1', creator_id: ID }, error: null };
    const state = await actions.decideProposal({}, form({ id: 'p1', decision: 'accepted' }));
    expect(state.message).toBe('Colaboración creada.');
    expect(writes('update').find((c) => c.table === 'creators')?.args[0]).toEqual({
      stage: 'onboarding',
      status: 'won',
      next_follow_up_at: null,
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
