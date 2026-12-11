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

| Component     | Folder                                     | Responsibility                                                             |
| ------------- | ------------------------------------------ | -------------------------------------------------------------------------- |
| Web app       | `src/app/`                                 | Pages, layouts and, later, server actions                                  |
| Environment   | `src/lib/env.ts`, `src/instrumentation.ts` | Validates `APP_ENV` before the server starts                               |
| Local gateway | `supabase/docker/gateway.conf`             | Serves Auth at `/auth/v1` and PostgREST at `/rest/v1`, like the hosted API |
| Database init | `supabase/docker/*.sql`                    | Supabase roles and JWT settings for the local Postgres                     |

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
volume, deleted by `docker compose down -v`. The schema (prospects in their
own tables, follow-ups, creators, launches and their five phases, amounts in
USD or COP with the TRM of the day) arrives with its own pull request.

## Security

- Sign-up is disabled in Auth; accounts are created by the owner only.
- Secrets never live in the repository: locally in `.env.local`, in stg and
  prod in Vercel.
- Every route is private once authentication lands; the pages carry
  `noindex`.

## Decisions

Decision records will be in `docs/adr/`.
