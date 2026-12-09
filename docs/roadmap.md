# Roadmap: wavival-os

Pending work of this repository. A closed item is deleted; its history stays
in git and the pull requests.

## Pending

| Item            | What is missing                                                                                                                                                                                        | Depends on                                |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------- |
| Authentication  | Owner account, password plus TOTP, private routes, OpenAPI reference with admin-only docs                                                                                                              | This scaffold                             |
| Schema          | Prospects in their own tables, follow-ups with auto-discard after 10 without reply, up to 3 subniches, creators, launches with five phases, USD and COP with the TRM of the day frozen per transaction | Authentication                            |
| Prospect import | Importer that reads the spreadsheet from outside the repository                                                                                                                                        | Schema                                    |
| Deployment      | CD to Vercel from the image's build stage for `dev`, `stg` and `prod`                                                                                                                                  | Vercel project and secrets from the owner |
