# AGENTS.md: wavival-os

Instructions for any AI coding agent working in this repository. What goes in
each section is in the Documentation Standard of `lumina-w/engineering-standards`
(`docs/engineering-standard/documentation-standard.md`, "AGENTS.md").

## Contents

<!-- toc -->

- [Mandatory standard](#mandatory-standard)
- [Project](#project)
- [Commands](#commands)
- [Architecture map](#architecture-map)
- [Conventions](#conventions)
- [Testing](#testing)
- [Constraints](#constraints)
- [Related repositories](#related-repositories)

<!-- tocstop -->

## Mandatory standard

Before any change, read `.agents/agent-standard.md` and follow it. It is the
Lúmina W agent standard, a byte-for-byte copy of `docs/agent-standard.md` in
`lumina-w/engineering-standards`: branches, commits, verification, collision
checks, pull requests, merging limits and documentation. Never edit the copy
here; change the canonical file and recopy it. This file adds only what is
specific to this repository and wins over the standard where they overlap.

The git flow of this repo is in `.claude/shared-git-flow.md`.

## Project

Wavival OS is wavival's private operating panel: it runs the creator
lifecycle, from acquisition (prospects and follow-ups) to launches. It is a
full-stack Next.js application (App Router) on Supabase, served at
`https://os.wavival.dev`. Only the owner signs in; a few helpers may get
accounts later, creators never do.

## Commands

Every command runs inside the Compose dev container, from the repository
root. This table is the only place they are written; the README links here.

| Task                               | Command                                                                             |
| ---------------------------------- | ----------------------------------------------------------------------------------- |
| Start the stack                    | `docker compose --env-file .env.local up --build`                                   |
| Run a command in the app container | `docker compose --env-file .env.local run --rm --no-deps app <command>`             |
| Install                            | `pnpm install --frozen-lockfile`                                                    |
| Test (full suite)                  | `pnpm test`                                                                         |
| Typecheck                          | `pnpm typecheck`                                                                    |
| Lint                               | `pnpm lint`                                                                         |
| Format                             | `pnpm format:check` (fix with `pnpm format`)                                        |
| Build                              | `pnpm build`                                                                        |
| Run locally                        | `pnpm dev` (started by `docker compose up`, at `http://app.wavival.localhost:3001`) |
| Local Supabase keys                | `pnpm supabase:keys` (prints the anon and service role keys for the env file)       |
| Create the owner account           | `pnpm owner:create` (asks for the password; the app is enrolled on first sign-in)   |
| Apply database migrations          | `pnpm db:migrate` (pending files of `supabase/migrations/`, to `DATABASE_URL`)      |
| Import the prospecting board       | `pnpm prospects:import -- <board.csv> [--dry-run]` (the CSV stays outside the repo) |
| Stop and wipe the local data       | `docker compose --env-file .env.local down -v`                                      |
| Tables of contents                 | `python3 <engineering-standards>/scripts/docs_toc.py --fix`                         |

`APP_ENV` (`local`, `dev`, `stg` or `prod`) is required; the app refuses to
start without a known value.

## Architecture map

| Folder                   | What lives there                                                                                      |
| ------------------------ | ----------------------------------------------------------------------------------------------------- |
| `src/app/`               | App Router routes, layouts and global styles (w-ui tokens and theme)                                  |
| `src/lib/`               | Server and shared code: `env.ts` validates the environment, `auth/` the sign-in steps, `crm/` the CRM |
| `src/proxy.ts`           | Runs before every page: refreshes the session and sends it to its sign-in step                        |
| `openapi.yaml`           | Contract of the route handlers, served to the owner at `/api/openapi.json` and `/api/docs`            |
| `scripts/`               | `supabase:keys`, `owner:create`, `db:migrate` and `prospects:import`                                  |
| `src/instrumentation.ts` | Startup hook: validates the environment before serving                                                |
| `supabase/migrations/`   | SQL migrations of the `crm` schema ([docs/domain.md](/docs/domain.md))                                |
| `supabase/docker/`       | Local Supabase: database init scripts and the gateway that serves `/auth/v1` and `/rest/v1`           |
| `tests/`                 | Vitest suites (jsdom)                                                                                 |
| `.github/workflows/`     | Callers of the shared engineering-standards workflows                                                 |

Details in [docs/architecture.md](/docs/architecture.md).

## Conventions

- UI comes from `@lumina-w/w-ui` only: components, tokens, icons and fonts.
  Never a local substitute or a hardcoded design value; a missing primitive
  is added upstream in w-ui.
- Imports go through the `@/` alias of `src/`, never a relative specifier;
  ESLint rejects one. A line that cannot comply carries `allow-parent-path`
  with its reason.
- Every route handler (`route.ts`) needs the API Reference Standard first:
  `openapi.yaml`, the admin-only `/api/openapi.json` and `/api/docs`, and a
  drift test.
- Amounts carry their currency (`USD` or `COP`) and the official TRM of the
  transaction's day, frozen on the transaction.

## Testing

Vitest with jsdom and Testing Library, in `tests/`. No test needs the
Compose database: `tests/schema.test.ts` applies every migration to an
in-process Postgres (PGlite) and checks the triggers and the owner-only
access; `tests/openapi.test.ts` is the drift test of `openapi.yaml`.
Run one file with `pnpm test tests/env.test.ts`.

## Constraints

- Language of end-user-facing text: Spanish.
- Never commit prospect or creator data, the import spreadsheet or any
  export: they hold third parties' personal data. The importer reads its file
  from outside the repository.
- Never commit an `.env` file other than `.env.example`; stg and prod values
  live in Vercel.
- The database is Supabase. Locally it runs in Compose (`supabase/docker/`);
  never point a local run at a hosted project.

## Related repositories

| Repository                       | What crosses between them                                                   |
| -------------------------------- | --------------------------------------------------------------------------- |
| `lumina-w/engineering-standards` | Shared workflows, hooks, agent standard and git flow this repository copies |
| `lumina-w/w-ui`                  | The design system package, `@lumina-w/w-ui`                                 |
