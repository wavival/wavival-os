# Roadmap: wavival-os

Pending work of this repository. A closed item is deleted; its history stays
in git and the pull requests.

## Pending

| Item                  | What is missing                                                                                                         | Depends on                                |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| Screens               | w-ui screens over the server actions: Today, prospects and their detail, machines and their checklist, metrics, sign-in | The w-ui release with the needed pieces   |
| Prospect import       | Importer that reads the spreadsheet (the board's columns) from outside the repository                                   | The spreadsheet from the owner            |
| Deployment            | CD to Vercel and the hosted Supabase project for `prod`, with the `crm` schema exposed and `pnpm db:migrate` in CD      | Vercel project and secrets from the owner |
| Course modules 4 to 7 | Rows of `crm.process_steps` for recording, the product, going live and the weekly maintenance                           | The owner finishing those classes         |
| Assistant             | Chat inside the app, on the Claude API, loaded with the method and the selected creator: messages, replies, call script | Screens                                   |
