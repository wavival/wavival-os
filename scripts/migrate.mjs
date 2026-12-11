// Applies supabase/migrations/*.sql in name order, each in its own
// transaction, and records it in supabase_migrations.schema_migrations, the
// history table of the Supabase CLI, so `supabase migration list` agrees.
//   DATABASE_URL comes from the env file (locally the Compose database; in
//   CD the project's direct connection string).
//   pnpm db:migrate
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import postgres from 'postgres';

export const MIGRATIONS_DIR = join(import.meta.dirname, '..', 'supabase', 'migrations');
const FILE = /^(\d{14})_([a-z0-9_]+)\.sql$/;

/** Migration files, sorted by version; throws on a name that does not match. */
export async function listMigrations(dir = MIGRATIONS_DIR) {
  const names = (await readdir(dir)).filter((name) => name.endsWith('.sql')).sort();
  return names.map((file) => {
    const match = FILE.exec(file);
    if (!match) throw new Error(`${file} is not <14-digit version>_<snake_case_name>.sql.`);
    return { version: match[1], name: match[2], path: join(dir, file) };
  });
}

/** The migrations not applied yet, in order. */
export function pending(migrations, applied) {
  const done = new Set(applied);
  return migrations.filter((migration) => !done.has(migration.version));
}

export async function migrate(sql, dir = MIGRATIONS_DIR, log = console.log) {
  await sql`create schema if not exists supabase_migrations`;
  await sql`
    create table if not exists supabase_migrations.schema_migrations (
      version text primary key,
      statements text[],
      name text
    )`;
  const applied = (await sql`select version from supabase_migrations.schema_migrations`).map(
    (row) => row.version,
  );
  const todo = pending(await listMigrations(dir), applied);
  for (const migration of todo) {
    const body = await readFile(migration.path, 'utf8');
    await sql.begin(async (tx) => {
      await tx.unsafe(body);
      await tx`
        insert into supabase_migrations.schema_migrations (version, statements, name)
        values (${migration.version}, ${[body]}, ${migration.name})`;
    });
    log(`Applied ${migration.version}_${migration.name}.`);
  }
  if (todo.length === 0) log('Nothing to apply.');
  return todo.map((migration) => migration.version);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error('DATABASE_URL is missing.');
    process.exit(1);
  }
  const sql = postgres(url, { max: 1, onnotice: () => {} });
  try {
    await migrate(sql);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  } finally {
    await sql.end();
  }
}
