# Contributing to wavival-os

## Contents

<!-- toc -->

- [Before you start](#before-you-start)
- [Setup](#setup)
- [Branches and commits](#branches-and-commits)
  - [Branch names](#branch-names)
  - [Commit messages](#commit-messages)
- [Making a change](#making-a-change)
- [Checks a pull request needs](#checks-a-pull-request-needs)
- [Review](#review)

<!-- tocstop -->

## Before you start

Every contributor, person or AI agent, follows the
[agent standard](/.agents/agent-standard.md) and the
[git flow](/.claude/shared-git-flow.md) of this repository. They cover
branches, commits, pull requests, verification and merging; this file only
adds what is specific here.

## Setup

Nothing beyond the README's Getting started. Prospect data is never part of
the setup: the importer reads its file from outside the repository and the
file is never committed.

## Branches and commits

The values below come from `rules/flow.json` (`branch_naming`) and
`rules/commit-format.env` in `lumina-w/engineering-standards`, which the hooks
and CI enforce. A test there keeps this table identical to them.

### Branch names

Format: `<type>/<short-kebab-case-description>`, or
`<type>/<TICKET-123>-<description>` with a ticket.

| Type       | Use it for                                    |
| ---------- | --------------------------------------------- |
| `feature`  | A new capability (`feat` is accepted too)     |
| `fix`      | A bug fix                                     |
| `chore`    | Maintenance with no behaviour change          |
| `refactor` | Restructuring code without changing behaviour |
| `docs`     | Documentation only                            |
| `test`     | Tests only                                    |
| `security` | A security fix or hardening                   |

- One task, one branch, one pull request.
- Never a `claude/` prefix or any tool's auto-generated name.
- Exempt: `renovate/*` and `dependabot/*`, opened by bots.

### Commit messages

Format: `<type>(<scope>): <imperative description>`

| Rule            | Value                                                            |
| --------------- | ---------------------------------------------------------------- |
| Scope           | Mandatory, from the list below                                   |
| Header length   | 72 characters at most (a trailing ` (#<number>)` does not count) |
| Description     | Imperative, lowercase after `: `, no trailing period, no em dash |
| Body            | Optional: why the change exists, not what the diff does          |
| Breaking change | `!` after the scope and a `BREAKING CHANGE:` footer              |

| Type       | Use it for                                    |
| ---------- | --------------------------------------------- |
| `feat`     | A new feature                                 |
| `fix`      | A bug fix                                     |
| `docs`     | Documentation only                            |
| `style`    | Formatting with no logic change               |
| `refactor` | Code change that neither fixes nor adds       |
| `perf`     | A performance improvement                     |
| `test`     | Adding or fixing tests                        |
| `build`    | Build system, packaging or dependency tooling |
| `ci`       | CI configuration and workflows                |
| `chore`    | Maintenance that fits no other type           |
| `revert`   | Reverting an earlier commit                   |

| Scope      | Area                             |
| ---------- | -------------------------------- |
| `api`      | API endpoints and contracts      |
| `ui`       | User interface                   |
| `db`       | Database, models and migrations  |
| `auth`     | Authentication and authorization |
| `ci`       | CI pipelines                     |
| `deploy`   | Deployment and infrastructure    |
| `docs`     | Documentation                    |
| `config`   | Configuration and rules          |
| `tests`    | Test suites and fixtures         |
| `security` | Security controls                |
| `deps`     | Dependencies                     |
| `core`     | Core domain logic                |
| `seo`      | Search engine optimization       |
| `a11y`     | Accessibility                    |
| `billing`  | Billing and payments             |
| `release`  | Versions and releases            |

Examples: `feat(auth): add password reset endpoint`,
`fix(ui): keep the toast above open dialogs`.

The pull request title uses the same format; it becomes the merge commit's
message.

## Making a change

1. Branch from `dev`, named as above.
2. Make the change with its test, and update any doc it makes false.
3. Commit in the format above.
4. Run the checks below, then open the pull request into `dev`.

The exact commands are in [`AGENTS.md`, Commands](/AGENTS.md#commands).

## Checks a pull request needs

| Check                     | What it verifies                                                                                               |
| ------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `ci / gate`               | Format, lint, typecheck, tests and build in the dev image; the runtime image runs as non-root and gets healthy |
| `gitleaks`                | No secret in any commit of the pull request                                                                    |
| `commit-lint`, `pr-title` | Commit and title format                                                                                        |
| `validate-pr-base`        | The base and head pair of the flow                                                                             |
| `docs / toc`              | Tables of contents are up to date                                                                              |

## Review

Pull requests into `dev` merge on their own once the checks pass. A change to
`.github/workflows/`, `.github/actions/` or `CODEOWNERS` also waits for the
owner's review (`.github/CODEOWNERS`). Only the owner merges into `main`.
