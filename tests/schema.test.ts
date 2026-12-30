// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';

type Migration = { version: string; name: string; path: string };
const { listMigrations, pending } = (await import(
  /* @vite-ignore */ path.join(process.cwd(), 'scripts', 'migrate.mjs')
)) as {
  listMigrations: () => Promise<Migration[]>;
  pending: (all: Migration[], applied: string[]) => Migration[];
};

const OWNER = { role: 'authenticated', aal: 'aal2', app_metadata: { role: 'owner' } };

/**
 * In-process Postgres with the pieces of Supabase the migrations rely on: the
 * `authenticated` role and `auth.jwt()`, read from request.jwt.claims as
 * PostgREST sets it. Every migration is applied in order.
 */
async function migratedDatabase() {
  const db = new PGlite();
  await db.exec(`
    create role authenticated nologin;
    create schema auth;
    create function auth.jwt() returns jsonb language sql stable as $$
      select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb
    $$;
    grant usage on schema auth to authenticated;
  `);
  for (const migration of await listMigrations()) {
    await db.exec(await readFile(migration.path, 'utf8'));
  }
  return db;
}

/** Runs one statement as the authenticated role with the given JWT claims. */
async function as<T>(db: PGlite, claims: object, query: string, params: unknown[] = []) {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(claims)]);
    await tx.exec('set local role authenticated');
    return (await tx.query<T>(query, params)).rows;
  });
}

async function newCreator(db: PGlite, name = 'Ana Creadora') {
  const [row] = await as<{ id: string }>(
    db,
    OWNER,
    'insert into crm.creators (name) values ($1) returning id',
    [name],
  );
  return row!.id;
}

let db: PGlite;
beforeAll(async () => {
  db = await migratedDatabase();
}, 60_000);

describe('migrations', () => {
  it('are named <version>_<name>.sql and only the new ones are pending', async () => {
    const all = await listMigrations();
    expect(all.length).toBeGreaterThan(0);
    expect(pending(all, [all[0]!.version])).toEqual(all.slice(1));
  });
});

describe('owner-only access', () => {
  it('lets the owner with both factors read and write', async () => {
    const id = await newCreator(db);
    const rows = await as<{ name: string }>(
      db,
      OWNER,
      'select name from crm.creators where id = $1',
      [id],
    );
    expect(rows).toEqual([{ name: 'Ana Creadora' }]);
  });

  it('hides every row from the owner with one factor and from other accounts', async () => {
    await newCreator(db);
    for (const claims of [
      { ...OWNER, aal: 'aal1' },
      { role: 'authenticated', aal: 'aal2', app_metadata: {} },
      { role: 'authenticated', aal: 'aal2', user_metadata: { role: 'owner' } },
    ]) {
      expect(await as(db, claims, 'select id from crm.creators')).toEqual([]);
      await expect(
        as(db, claims, `insert into crm.creators (name) values ('Intruso')`),
      ).rejects.toThrow(/row-level security/);
    }
  });

  it('keeps the state history read-only', async () => {
    await expect(
      as(
        db,
        OWNER,
        `insert into crm.state_changes (creator_id, to_state) values (gen_random_uuid(), 'partner')`,
      ),
    ).rejects.toThrow(/permission denied/);
  });
});

const creatorRow = async (id: string) =>
  (
    await as<{
      state: string;
      status: string;
      status_reason: string | null;
      next_follow_up_at: string | null;
      first_contact_at: string | null;
    }>(
      db,
      OWNER,
      'select state, status, status_reason, next_follow_up_at, first_contact_at from crm.creators where id = $1',
      [id],
    )
  )[0]!;

describe('creators', () => {
  it('records every state change', async () => {
    const id = await newCreator(db);
    await as(db, OWNER, `update crm.creators set state = 'warming' where id = $1`, [id]);
    await as(db, OWNER, `update crm.creators set notes = 'sin cambio de estado' where id = $1`, [
      id,
    ]);
    await as(db, OWNER, `update crm.creators set state = 'ready_to_send' where id = $1`, [id]);
    const history = await as<{ from_state: string | null; to_state: string }>(
      db,
      OWNER,
      'select from_state, to_state from crm.state_changes where creator_id = $1 order by id',
      [id],
    );
    expect(history).toEqual([
      { from_state: null, to_state: 'to_study' },
      { from_state: 'to_study', to_state: 'warming' },
      { from_state: 'warming', to_state: 'ready_to_send' },
    ]);
  });

  it('keeps the status in step with the state', async () => {
    const id = await newCreator(db);
    await as(db, OWNER, `update crm.creators set state = 'partner' where id = $1`, [id]);
    expect((await creatorRow(id)).status).toBe('won');
    await as(db, OWNER, `update crm.creators set state = 'replied' where id = $1`, [id]);
    expect((await creatorRow(id)).status).toBe('open');
    await as(db, OWNER, `update crm.creators set status = 'discarded' where id = $1`, [id]);
    expect((await creatorRow(id)).state).toBe('discarded');
    await as(db, OWNER, `update crm.creators set status = 'lost' where id = $1`, [id]);
    expect(await creatorRow(id)).toMatchObject({ state: 'discarded', status: 'lost' });
  });

  it('bounds the score to the method', async () => {
    const id = await newCreator(db);
    await as(db, OWNER, `update crm.creators set score = 130 where id = $1`, [id]);
    await expect(
      as(db, OWNER, `update crm.creators set score = 131 where id = $1`, [id]),
    ).rejects.toThrow(/check constraint/);
  });

  it('accepts at most three subniches', async () => {
    const id = await newCreator(db);
    const niches = await as<{ id: string }>(
      db,
      OWNER,
      `insert into crm.niches (name) values ('Fitness'), ('Nutrición'), ('Yoga'), ('Running') returning id`,
    );
    for (const niche of niches.slice(0, 3)) {
      await as(db, OWNER, 'insert into crm.creator_niches values ($1, $2)', [id, niche.id]);
    }
    await expect(
      as(db, OWNER, 'insert into crm.creator_niches values ($1, $2)', [id, niches[3]!.id]),
    ).rejects.toThrow(/at most 3 subniches/);
  });
});

describe('contacts', () => {
  /** A touch `day` days after the first message of the test, at 10:00 Colombia. */
  async function contact(creator: string, direction: 'outbound' | 'inbound', day: number) {
    await as(
      db,
      OWNER,
      `insert into crm.contacts (creator_id, channel, direction, occurred_at, summary)
       values ($1, 'instagram_dm', $2, timestamptz '2026-12-01 10:00-05' + make_interval(days => $3), 'Mensaje')`,
      [creator, direction, day],
    );
  }
  const iso = (day: number) => new Date(`2026-12-${String(day).padStart(2, '0')}T15:00:00.000Z`);

  it('schedules the day 3, 7 and 14 follow-ups from the first message', async () => {
    const id = await newCreator(db);
    await contact(id, 'outbound', 0);
    expect(await creatorRow(id)).toMatchObject({
      state: 'sent',
      first_contact_at: iso(1),
      next_follow_up_at: iso(4),
    });
    await contact(id, 'outbound', 3);
    expect(await creatorRow(id)).toMatchObject({ state: 'follow_up_1', next_follow_up_at: iso(8) });
    await contact(id, 'outbound', 7);
    expect(await creatorRow(id)).toMatchObject({
      state: 'follow_up_2',
      next_follow_up_at: iso(15),
    });
  });

  it('discards on the fourth message or on day 14 with no reply', async () => {
    const byCount = await newCreator(db);
    for (const day of [0, 3, 7]) await contact(byCount, 'outbound', day);
    await contact(byCount, 'outbound', 10);
    expect(await creatorRow(byCount)).toMatchObject({
      state: 'discarded',
      status: 'discarded',
      status_reason: 'no_reply',
      next_follow_up_at: null,
    });

    const byDay = await newCreator(db);
    await contact(byDay, 'outbound', 0);
    await contact(byDay, 'outbound', 14);
    expect((await creatorRow(byDay)).state).toBe('discarded');
  });

  it('a reply ends the sequence; a creator put back on the board starts a new one', async () => {
    const id = await newCreator(db);
    for (const day of [0, 3, 7]) await contact(id, 'outbound', day);
    await contact(id, 'inbound', 8);
    expect(await creatorRow(id)).toMatchObject({ state: 'replied', next_follow_up_at: null });
    await as(db, OWNER, `update crm.creators set state = 'ready_to_send' where id = $1`, [id]);
    await contact(id, 'outbound', 9);
    expect(await creatorRow(id)).toMatchObject({ state: 'sent', next_follow_up_at: iso(13) });
  });

  it('continues the sequence of an imported creator from the state the board brought', async () => {
    const id = await newCreator(db, 'Importada');
    await as(
      db,
      OWNER,
      `update crm.creators set state = 'follow_up_1', first_contact_at = timestamptz '2026-12-01 10:00-05' where id = $1`,
      [id],
    );
    await contact(id, 'outbound', 7);
    expect(await creatorRow(id)).toMatchObject({
      state: 'follow_up_2',
      next_follow_up_at: iso(15),
    });
  });

  it('leaves the board alone once the creator replied', async () => {
    const id = await newCreator(db);
    await contact(id, 'outbound', 0);
    await contact(id, 'inbound', 1);
    await contact(id, 'outbound', 2);
    expect((await creatorRow(id)).state).toBe('replied');
  });

  it('reopens a discarded creator that replies late', async () => {
    const id = await newCreator(db);
    await contact(id, 'outbound', 0);
    await contact(id, 'outbound', 14);
    expect((await creatorRow(id)).status).toBe('discarded');
    await contact(id, 'inbound', 20);
    expect(await creatorRow(id)).toMatchObject({
      state: 'replied',
      status: 'open',
      status_reason: null,
    });
  });

  it('discard_unanswered applies the day-14 rule to everyone still waiting', async () => {
    const stale = await newCreator(db, 'Sin respuesta');
    await contact(stale, 'outbound', 0);
    const fresh = await newCreator(db, 'Reciente');
    await contact(fresh, 'outbound', 12);
    const [result] = await as<{ discarded: number }>(
      db,
      OWNER,
      `select crm.discard_unanswered(timestamptz '2026-12-15 10:00-05') as discarded`,
    );
    expect(result!.discarded).toBeGreaterThanOrEqual(1);
    expect((await creatorRow(stale)).state).toBe('discarded');
    expect((await creatorRow(fresh)).state).toBe('sent');
  });
});

describe('demos, meetings and proposals move the board forward', () => {
  it('demo sent, call scheduled, proposal sent and accepted', async () => {
    const id = await newCreator(db);
    await as(db, OWNER, `update crm.creators set state = 'replied' where id = $1`, [id]);
    await as(
      db,
      OWNER,
      `insert into crm.demos (creator_id, url, status) values ($1, 'https://demo.example/ana', 'sent')`,
      [id],
    );
    expect((await creatorRow(id)).state).toBe('demo_sent');
    await as(
      db,
      OWNER,
      `insert into crm.meetings (creator_id, scheduled_at) values ($1, '2026-12-20 10:00-05')`,
      [id],
    );
    expect((await creatorRow(id)).state).toBe('call_scheduled');
    const [proposal] = await as<{ id: string }>(
      db,
      OWNER,
      `insert into crm.proposals (creator_id, model, revenue_share_percent, status)
       values ($1, 'revenue_share', 50, 'sent') returning id`,
      [id],
    );
    expect((await creatorRow(id)).state).toBe('proposal_sent');
    await as(db, OWNER, `update crm.proposals set status = 'accepted' where id = $1`, [
      proposal!.id,
    ]);
    expect(await creatorRow(id)).toMatchObject({ state: 'partner', status: 'won' });
  });

  it('never moves a creator backwards', async () => {
    const id = await newCreator(db);
    await as(db, OWNER, `update crm.creators set state = 'call_scheduled' where id = $1`, [id]);
    await as(
      db,
      OWNER,
      `insert into crm.demos (creator_id, url, status) values ($1, 'https://demo.example/x', 'sent')`,
      [id],
    );
    expect((await creatorRow(id)).state).toBe('call_scheduled');
  });
});

describe('machines', () => {
  const steps = async (machine: string) =>
    as<{ key: string; status: string }>(
      db,
      OWNER,
      `select s.key, ms.status from crm.machine_steps ms join crm.process_steps s on s.id = ms.step_id
       where ms.machine_id = $1 order by s.module, s.position`,
      [machine],
    );

  it('seeds the course steps of modules 2 and 3', async () => {
    const seeded = await as<{ module: number; faces: string[]; n: string }>(
      db,
      OWNER,
      'select module, faces::text[] as faces, count(*)::text as n from crm.process_steps group by module, faces order by module, faces',
    );
    expect(seeded).toEqual([
      { module: 2, faces: ['avatar'], n: '8' },
      { module: 2, faces: ['creator'], n: '2' },
      { module: 2, faces: ['self'], n: '5' },
      { module: 3, faces: ['creator', 'self', 'avatar'], n: '10' },
    ]);
  });

  it('gives a new machine the steps of its face', async () => {
    const [self] = await as<{ id: string }>(
      db,
      OWNER,
      `insert into crm.machines (name, face) values ('Mi máquina', 'self') returning id`,
    );
    const mine = await steps(self!.id);
    expect(mine).toHaveLength(15);
    expect(mine[0]).toEqual({ key: 'm2p2.inventory', status: 'pending' });
    expect(mine.map((s) => s.key)).toContain('m3.review');
    expect(mine.map((s) => s.key)).not.toContain('m2p3.agreement');
  });

  it('requires the creator when the face is a creator, and copies its steps', async () => {
    await expect(
      as(db, OWNER, `insert into crm.machines (name, face) values ('Sin creador', 'creator')`),
    ).rejects.toThrow(/check constraint/);
    const creator = await newCreator(db, 'Socia');
    const [machine] = await as<{ id: string }>(
      db,
      OWNER,
      `insert into crm.machines (name, face, creator_id) values ('Máquina Socia', 'creator', $1) returning id`,
      [creator],
    );
    expect((await steps(machine!.id)).map((s) => s.key).slice(0, 2)).toEqual([
      'm2p3.agreement',
      'm2p3.proofs',
    ]);
  });

  it('stamps done_at and spreads a new step to the existing machines', async () => {
    const [machine] = await as<{ id: string }>(
      db,
      OWNER,
      `insert into crm.machines (name, face) values ('Otra', 'self') returning id`,
    );
    const [step] = await as<{ id: string }>(
      db,
      OWNER,
      `select id from crm.machine_steps where machine_id = $1 limit 1`,
      [machine!.id],
    );
    await as(db, OWNER, `update crm.machine_steps set status = 'done' where id = $1`, [step!.id]);
    const [done] = await as<{ done_at: string | null }>(
      db,
      OWNER,
      'select done_at from crm.machine_steps where id = $1',
      [step!.id],
    );
    expect(done!.done_at).not.toBeNull();
    await as(
      db,
      OWNER,
      `insert into crm.process_steps (module, module_title, position, key, title, faces)
       values (4, 'Graba y monta el video', 10, 'm4.test_step', 'Paso de prueba', '{self,creator}')`,
    );
    expect((await steps(machine!.id)).map((s) => s.key)).toContain('m4.test_step');
  });
});

describe('amounts', () => {
  it('require their currency and TRM', async () => {
    const creator = await newCreator(db);
    const [collaboration] = await as<{ id: string }>(
      db,
      OWNER,
      'insert into crm.collaborations (creator_id) values ($1) returning id',
      [creator],
    );
    await expect(
      as(
        db,
        OWNER,
        `insert into crm.revenues (collaboration_id, kind, occurred_on, amount, currency)
         values ($1, 'gross_sales', '2026-12-01', 1000, 'USD')`,
        [collaboration!.id],
      ),
    ).rejects.toThrow(/trm/);
    await expect(
      as(
        db,
        OWNER,
        `insert into crm.proposals (creator_id, model, fixed_fee) values ($1, 'fixed_fee', 500)`,
        [creator],
      ),
    ).rejects.toThrow(/check constraint/);
  });
});
