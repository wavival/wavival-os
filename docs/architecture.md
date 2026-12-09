# Architecture: wavival-os

Wavival OS is a server-rendered Next.js application on Supabase, used by one
person: the owner. It holds third parties' personal data (prospects and
creators), so nothing is public, the pages are not indexed and data never
enters the repository.

## Contents

<!-- toc -->

- [Components](#components)
- [Data flow](#data-flow)
- [External services](#external-services)
- [Data and storage](#data-and-storage)
- [Security](#security)
- [Decisions](#decisions)

<!-- tocstop -->

## Components

| Component     | Folder                                        | Responsibility                                                             |
| ------------- | --------------------------------------------- | -------------------------------------------------------------------------- |
| Web app       | `src/app/`                                    | Pages, layouts and, later, server actions                                  |
| Environment   | `src/lib/env.ts`, `src/instrumentation.ts`    | Validates `APP_ENV` before the server starts                               |
| Local gateway | `supabase/docker/gateway.conf`                | Serves Auth at `/auth/v1` and PostgREST at `/rest/v1`, like the hosted API |
| Database init | `supabase/docker/*.sql`                       | Supabase roles and JWT settings for the local Postgres                     |
| Migrations    | `supabase/migrations/`, `scripts/migrate.mjs` | The `crm` schema and its row level security, applied by `pnpm db:migrate`  |
| Domain        | `src/lib/crm/domain.ts`                       | Spanish labels of the CRM stages, phases and statuses                      |

## Data flow

The browser only talks to the Next.js server, which talks to Supabase.

```mermaid
flowchart LR
  browser[Browser] --> next[Next.js server]
  next --> gateway[Gateway]
  gateway --> auth[Auth]
  gateway --> rest[PostgREST]
  auth --> db[(Postgres)]
  rest --> db
  auth --> mail[Mailpit, local only]
```

## External services

| Service  | Used for                                             | Configured by                                        |
| -------- | ---------------------------------------------------- | ---------------------------------------------------- |
| Supabase | Database, Auth (password plus TOTP) and the data API | `APP_URL`, `JWT_SECRET`, `POSTGRES_PASSWORD` locally |
| Vercel   | Hosting of `dev`, `stg` and `prod` (pending)         | Project settings in Vercel                           |

## Data and storage

Postgres holds everything. Locally its data lives in the `db-data` Compose
volume, deleted by `docker compose down -v`.

The CRM lives in the `crm` schema, created by `supabase/migrations/`:
creators with their channels, subniches and stage history, contacts, Looms,
meetings, proposals, collaborations, launches and revenues. The stages,
phases and rules are in [docs/domain.md](/docs/domain.md). PostgREST exposes
`crm` next to `public` (`PGRST_DB_SCHEMAS` locally, the exposed schemas of the
hosted project).

`pnpm db:migrate` (`scripts/migrate.mjs`) applies the pending migrations to
`DATABASE_URL`, each in a transaction, and records them in
`supabase_migrations.schema_migrations`, the Supabase CLI history table.
Compose sets `DATABASE_URL` to the local database; CD uses the project's.

## Security

- Sign-up is disabled in Auth; accounts are created by the owner only.
- Secrets never live in the repository: locally in `.env.local`, in stg and
  prod in Vercel.
- Every route is private once authentication lands; the pages carry
  `noindex`.

## Decisions

Decision records will be in `docs/adr/`.
