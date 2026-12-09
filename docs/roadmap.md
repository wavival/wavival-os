# Roadmap: wavival-os

Pending work of this repository. A closed item is deleted; its history stays
in git and the pull requests.

## Pending

| Item                          | What is missing                                                                           | Depends on                                |
| ----------------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------- |
| Authentication                | Owner account, password plus TOTP, private routes, OpenAPI reference with admin-only docs | This scaffold                             |
| Prospect management           | Prospect list with filters, create and edit, stage changes                                | Authentication, schema                    |
| Contact history               | Timeline of contacts and follow-ups, next follow-up date                                  | Prospect management                       |
| Looms, meetings and proposals | Records tied to the prospect, with their statuses                                         | Prospect management                       |
| Collaborations                | Closed collaborations, their launches, phases and revenues                                | Looms, meetings and proposals             |
| Commercial dashboard          | Funnel by stage, conversion and amounts                                                   | Collaborations                            |
| Prospect import               | Importer that reads the spreadsheet from outside the repository                           | The spreadsheet from the owner            |
| Deployment                    | CD to Vercel from the image's build stage for `dev`, `stg` and `prod`                     | Vercel project and secrets from the owner |
