# Roadmap: wavival-os

Pending work of this repository. A closed item is deleted; its history stays
in git and the pull requests.

## Pending

| Item                 | What is missing                                                                                                    | Depends on                                |
| -------------------- | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------- |
| CRM screens          | w-ui screens over the server actions: prospects, pipeline, follow-ups, contacts, proposals, collaborations         | The owner's go-ahead for the UI           |
| Sign-in screens      | w-ui screens of `/entrar`, `/entrar/autenticador` and `/entrar/codigo` over the existing sign-in actions           | CRM screens                               |
| Commercial dashboard | The page over `src/lib/crm/metrics.ts`: funnel by stage, close rate, weekly activity and amounts                   | CRM screens                               |
| Prospect import      | Importer that reads the spreadsheet from outside the repository                                                    | The spreadsheet from the owner            |
| Deployment           | CD to Vercel and the hosted Supabase project for `prod`, with the `crm` schema exposed and `pnpm db:migrate` in CD | Vercel project and secrets from the owner |
