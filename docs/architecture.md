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

| Component     | Folder                                     | Responsibility                                                                    |
| ------------- | ------------------------------------------ | --------------------------------------------------------------------------------- |
| Web app       | `src/app/`                                 | Pages, layouts and the sign-in screens and server actions (`src/app/entrar/`)     |
| Environment   | `src/lib/env.ts`, `src/instrumentation.ts` | Validates `APP_ENV` and the Supabase URL and key before the server starts         |
| Proxy         | `src/proxy.ts`, `src/lib/auth/`            | Refreshes the session and sends each request to its sign-in step                  |
| API reference | `openapi.yaml`, `src/app/api/`             | Contract of the route handlers, served to the owner only                          |
| Scripts       | `scripts/`                                 | `supabase:keys` (local keys), `owner:create` (the owner account) and `db:migrate` |
| Local gateway | `supabase/docker/gateway.conf`             | Serves Auth at `/auth/v1` and PostgREST at `/rest/v1`, like the hosted API        |
| Database init | `supabase/docker/*.sql`                    | Supabase roles and JWT settings for the local Postgres                            |
| Migrations    | `supabase/migrations/`                     | The `crm` schema and its row level security, applied by `pnpm db:migrate`         |
| Domain        | `src/lib/crm/domain.ts`                    | Spanish labels of the board states, faces, step statuses and the method's limits  |
| CRM forms     | `src/lib/crm/forms.ts`                     | zod validation of every CRM form, with Spanish field errors                       |
| CRM actions   | `src/lib/crm/actions.ts`                   | Server actions that write the CRM, each one checking the owner with both factors  |
| CRM reads     | `src/lib/crm/queries.ts`                   | Reads of creators, the Today page, machines, collaborations and metrics rows      |
| TRM           | `src/lib/crm/trm.ts`                       | Official TRM of a day from datos.gov.co, frozen on proposals and revenues         |
| Metrics       | `src/lib/crm/metrics.ts`, `schedule.ts`    | Funnel, close rate, revenue totals, weekly activity and follow-up days            |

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

The CRM lives in the `crm` schema, created by `supabase/migrations/`. Its
board states, cadence and rules are in [docs/domain.md](/docs/domain.md).

- Creators, with channels, subniches and state history; contacts (the touches
  that schedule the follow-ups); demos; meetings; proposals.
- Collaborations, launches and revenues, for after the first partner.
- Machines, with the course steps as their checklist.
- The database enforces the board with triggers, so every client (the app,
  the importer, a future agent) gets the same board.
- PostgREST exposes `crm` next to `public` (`PGRST_DB_SCHEMAS` locally, the
  exposed schemas of the hosted project).

Amounts are written by the server actions of `src/lib/crm/actions.ts` with
their currency and the official TRM of their day, read from the open dataset
of the Superintendencia Financiera on datos.gov.co (`32sa-8pi3`) and frozen on
the row; when the source does not answer, the action saves nothing and says so.

`pnpm db:migrate` (`scripts/migrate.mjs`) applies the pending migrations to
`DATABASE_URL`, each in a transaction, and records them in
`supabase_migrations.schema_migrations`, the Supabase CLI history table.
Compose sets `DATABASE_URL` to the local database; CD uses the project's.

## Security

- Sign-up is disabled in Auth; the owner account is created with
  `pnpm owner:create` and carries `app_metadata.role = 'owner'`, which only
  the service role can set.
- Sign-in is a password, then a code from an authenticator app (TOTP),
  enrolled on the first sign-in. `src/lib/auth/access.ts` decides the step:
  signed out (`/entrar`), no app yet (`/entrar/autenticador`), app enrolled
  (`/entrar/codigo`), both factors (`aal2`, the rest of the app). Any account
  but the owner's counts as signed out.
- The proxy validates the user against Auth on every request (`getUser`),
  never trusting the cookie alone. Failures answer one generic sentence, so
  nothing tells whether an email has an account.
- The API reference (`/api/openapi.json`, `/api/docs`) answers `404` to
  anyone but the owner with both factors; Swagger UI is served from the app,
  never a CDN. `tests/openapi.test.ts` fails when `openapi.yaml` and the
  route handlers differ.
- Secrets never live in the repository: locally in `.env.local`, in stg and
  prod in Vercel.
- Every page is private; the pages carry `noindex`.

## Decisions

Decision records will be in `docs/adr/`.
