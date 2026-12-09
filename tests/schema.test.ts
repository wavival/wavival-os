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

  it('keeps the stage history read-only', async () => {
    await expect(
      as(
        db,
        OWNER,
        `insert into crm.stage_changes (creator_id, to_stage) values (gen_random_uuid(), 'agreement')`,
      ),
    ).rejects.toThrow(/permission denied/);
  });
});

describe('creators', () => {
  it('records every stage change', async () => {
    const id = await newCreator(db);
    await as(db, OWNER, `update crm.creators set stage = 'qualification' where id = $1`, [id]);
    await as(db, OWNER, `update crm.creators set notes = 'sin cambio de etapa' where id = $1`, [
      id,
    ]);
    await as(db, OWNER, `update crm.creators set stage = 'first_contact' where id = $1`, [id]);
    const history = await as<{ from_stage: string | null; to_stage: string }>(
      db,
      OWNER,
      'select from_stage, to_stage from crm.stage_changes where creator_id = $1 order by id',
      [id],
    );
    expect(history).toEqual([
      { from_stage: null, to_stage: 'prospecting' },
      { from_stage: 'prospecting', to_stage: 'qualification' },
      { from_stage: 'qualification', to_stage: 'first_contact' },
    ]);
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
  async function contact(creator: string, direction: 'outbound' | 'inbound', minute: number) {
    await as(
      db,
      OWNER,
      `insert into crm.contacts (creator_id, channel, direction, occurred_at, summary)
       values ($1, 'instagram_dm', $2, timestamptz '2026-12-01 10:00-05' + make_interval(mins => $3), 'Mensaje')`,
      [creator, direction, minute],
    );
  }
  const status = async (id: string) =>
    (
      await as<{ status: string; status_reason: string | null }>(
        db,
        OWNER,
        'select status, status_reason from crm.creators where id = $1',
        [id],
      )
    )[0]!;

  it('discards an open prospect after ten outbound contacts with no reply', async () => {
    const id = await newCreator(db);
    for (let i = 0; i < 9; i++) await contact(id, 'outbound', i);
    expect((await status(id)).status).toBe('open');
    await contact(id, 'outbound', 9);
    expect(await status(id)).toEqual({ status: 'discarded', status_reason: 'no_reply' });
  });

  it('restarts the count after a reply', async () => {
    const id = await newCreator(db);
    for (let i = 0; i < 9; i++) await contact(id, 'outbound', i);
    await contact(id, 'inbound', 9);
    for (let i = 10; i < 19; i++) await contact(id, 'outbound', i);
    expect((await status(id)).status).toBe('open');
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
