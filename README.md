# Wavival OS

Private operating panel of wavival: the creator lifecycle, from acquisition to launches.

[![CI](https://github.com/wavival/wavival-os/actions/workflows/ci.yml/badge.svg?branch=dev)](https://github.com/wavival/wavival-os/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/wavival/wavival-os)](https://github.com/wavival/wavival-os/releases)
[![License](https://img.shields.io/badge/license-Proprietary-blue)](/LICENSE)

## Contents

<!-- toc -->

- [Overview](#overview)
- [Environments](#environments)
- [Stack](#stack)
- [Getting started](#getting-started)
- [Configuration](#configuration)
- [Architecture](#architecture)
- [Deployment](#deployment)
- [Documentation](#documentation)
- [Contributing](#contributing)
- [Security](#security)
- [License](#license)

<!-- tocstop -->

## Overview

Wavival OS runs wavival's work as Socio Invisible: the prospecting board of
expert creators (score, messages, day 3, 7 and 14 follow-ups, demo page,
call, proposal), the sales machine built with each face (a partner creator,
the owner or an AI avatar) and the course methodology as that machine's
checklist. Only the owner uses it; creators never get access.

It is a single repository: a Next.js application on Supabase, with no
separate backend.

## Environments

| Environment | URL                                 | Deployed from    |
| ----------- | ----------------------------------- | ---------------- |
| `local`     | <http://app.wavival.localhost:3001> | the working tree |
| `prod`      | <https://os.wavival.dev>            | `main`           |

`dev` and `stg` get their URLs with the deployment pull request. Hostnames
and ports follow the
[Environment Standard](https://github.com/lumina-w/engineering-standards/blob/main/docs/engineering-standard/environment-standard.md).

## Stack

| Layer             | Technology                                | Version                        |
| ----------------- | ----------------------------------------- | ------------------------------ |
| Language          | TypeScript                                | 6.0                            |
| Runtime           | Node.js                                   | 24                             |
| Framework         | Next.js (App Router)                      | 16.5                           |
| UI                | React and `@lumina-w/w-ui`                | 19.3 and 3.9                   |
| Styles            | Tailwind CSS                              | 4.3                            |
| Database and auth | Supabase (Postgres 17, GoTrue, PostgREST) | self-hosted in Compose locally |
| Tests             | Vitest and Testing Library                | 5.1                            |

## Getting started

Prerequisites: Docker and an editor with Dev Containers support.

1. Clone the repository and open it in its devcontainer.
2. Copy `.env.example` to `.env.local` and change every value.
3. Run `docker compose --env-file .env.local up --build` and open
   <http://app.wavival.localhost:3001>. Mail sent by Auth is in Mailpit at
   <http://localhost:55462>.

Every command (install, tests, lint, build, run) is in
[`AGENTS.md`, Commands](/AGENTS.md#commands).

## Configuration

The full list, with example values, is in [`.env.example`](/.env.example).

| Variable                    | Purpose                                                          | Required                |
| --------------------------- | ---------------------------------------------------------------- | ----------------------- |
| `APP_ENV`                   | Where the app runs: `local`, `dev`, `stg` or `prod`              | yes                     |
| `NODE_VERSION`              | Node version Compose passes to the Dockerfile, equal to `.nvmrc` | yes                     |
| `APP_URL`                   | The app's origin; Auth redirects and mail links point here       | yes                     |
| `POSTGRES_PASSWORD`         | Password of the local database and its service roles             | local and dev           |
| `JWT_SECRET`                | Secret that signs the local Supabase JWTs                        | local and dev           |
| `JWT_EXPIRY`                | Lifetime of a session JWT, in seconds                            | local and dev           |
| `SMTP_ADMIN_EMAIL`          | Sender of the local Auth mail                                    | local and dev           |
| `SUPABASE_URL`              | The Supabase API as the server reaches it (the local gateway)    | yes                     |
| `SUPABASE_ANON_KEY`         | Anon key of that API; locally from `pnpm supabase:keys`          | yes                     |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role key, read only by `pnpm owner:create`               | when creating the owner |
| `OWNER_EMAIL`               | Email of the owner account `pnpm owner:create` creates           | when creating the owner |

## Architecture

The browser talks to the Next.js server, which renders the pages and reads
and writes through Supabase: Auth for the session and PostgREST over
Postgres for the data. Details in
[docs/architecture.md](/docs/architecture.md).

## Deployment

A merge into `dev` deploys `dev`, the daily promotion to `stg` deploys `stg`
and the owner's merge into `main` deploys production, on Vercel, from the
image's build stage. The deployment workflow is still pending
([docs/roadmap.md](/docs/roadmap.md)).

## Documentation

- [docs/](/docs): architecture, domain, screens, UI inventory and roadmap.

## Contributing

See [CONTRIBUTING.md](/CONTRIBUTING.md).

## Security

Report vulnerabilities privately as [SECURITY.md](/SECURITY.md) explains,
never in a public issue.

## License

Proprietary: all rights reserved by wavival. See [LICENSE](/LICENSE).
