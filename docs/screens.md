# Screens: wavival-os

The pages of the app, how they relate and what each one holds. Every page
composes `@lumina-w/w-ui` only; this file names the pieces by role, not by
component, so the library decides the primitive. Reads come from
`src/lib/crm/queries.ts`, writes from `src/lib/crm/actions.ts`; both are
named per block. All copy is in Spanish.

## Contents

<!-- toc -->

- [Map](#map)
- [Shell](#shell)
- [Entrar](#entrar)
- [Hoy](#hoy)
- [Prospectos](#prospectos)
- [Prospecto](#prospecto)
- [Máquinas](#máquinas)
- [Máquina](#máquina)
- [Métricas](#métricas)
- [Shared pieces](#shared-pieces)
- [Later](#later)

<!-- tocstop -->

## Map

```text
/entrar                      sign-in, step 1 (password)
/entrar/autenticador         step 2 (TOTP), first time enrolls
/entrar/codigo               step 3 (recovery code)
/                            redirects to /hoy
/hoy                         the day's work, in the method's order
/prospectos                  the board: list with filters
/prospectos/nuevo            create a creator
/prospectos/[id]             one creator: timeline, card, demo, call, proposal
/maquinas                    the sales machines
/maquinas/nueva              create a machine
/maquinas/[id]               one machine: the course checklist
/metricas                    the weekly review
/api/docs, /api/openapi.json API reference (exists, owner only)
```

Navigation: the shell links Hoy, Prospectos, Máquinas and Métricas. Every
creator name anywhere links to `/prospectos/[id]`; every machine name to
`/maquinas/[id]`. A partner's page links to its machine and the machine's
page to its creator. `/colaboraciones` (proposals, launches, revenues) stays
out of the shell until the first machine is live; its reads and actions exist.

## Shell

Present on every page but `/entrar*`.

- Side navigation (top bar on a phone) with the four sections and a count
  next to Hoy (replies waiting plus follow-ups due) and Prospectos (open
  creators).
- Page header: title, one-line description, primary action on the right.
- Global "Registrar toque" button in the header of every page: opens the
  touch form (see [Shared pieces](#shared-pieces)) with a creator picker.
- Toasts for the `ActionState` messages the actions return.
- Signed-in owner menu: email, "Salir".

## Entrar

Three steps, one route each, over the existing actions in `src/app/entrar/`.

| Route                  | Holds                                                                           | Action            |
| ---------------------- | ------------------------------------------------------------------------------- | ----------------- |
| `/entrar`              | Email and password, "Continuar"; error line for a wrong pair                    | `signIn`          |
| `/entrar/autenticador` | 6-digit code field; on first sign-in the QR and secret to enroll, then the code | `verifyTotp`      |
| `/entrar/codigo`       | Recovery code field, link back to the authenticator                             | `useRecoveryCode` |

No sign-up, no password reset: the account is created by `pnpm owner:create`.

## Hoy

Data: `todayData()` turned into `todayBoard()`. Order is the method's order
and never changes.

1. **Header strip**: four tiles. Replies waiting (red when > 0), follow-ups
   overdue and due today, outbound contacts sent today per channel against
   20 to 30 (one tile per channel used today), and the queue (`to_study` +
   `warming` + `ready_to_send`, amber under 30 with "buscar más").
   Header action: "Cerrar secuencias del día 14" (`closeStaleSequences`),
   which reports how many it discarded.
2. **Respondieron**: one row per creator whose last touch is inbound. Name,
   channel, when, the reply text, state tag. Actions: "Responder" opens the
   touch form prefilled as outbound; "Mover a" state picker (`moveState`).
   Empty state: "Nadie espera respuesta."
3. **Seguimientos**: follow-ups overdue first, then today. Name, day of the
   sequence (3, 7, 14, or more), state tag, "cierre" badge on day 14 or
   later. Action: "Registrar" opens the touch form. Empty state: "Sin
   seguimientos para hoy."
4. **Demos por construir**: creators in `replied` with no demo. Name, angle,
   "Agregar demo" opens the demo form (`addDemo`).
5. **Llamadas de hoy**: meetings scheduled today. Time, name, kind, link to
   the creator page (the dossier lives there).
6. **Listos para enviar**: creators in `ready_to_send`, up to the day's cap.
   Table: name, score, channel, version, angle, "Enviado" button that
   records an outbound touch in one click (`addContact` with a default
   summary "Primer mensaje, versión A/B"). The counter of the header strip
   updates.

The page states the rule in its footer: the owner sends every message by
hand; the system schedules and never sends.

## Prospectos

Data: `listCreators(filters)`. Header action: "Nuevo prospecto" and
"Importar": the import is a command (`pnpm prospects:import`), so the button
opens a short dialog with the command and the expected columns.

1. **State strip**: one chip per board state with its count, in order; the
   active chip filters. "Todos" first. Status filter (en proceso, socio,
   dijo que no, descartado) and a search box (name, email).
2. **Table**: name (link) with primary handle and followers under it;
   subniches; score with the signal bonus as a small tag; state tag; next
   step; next date (red when past); channel of the primary link; updated.
   Sorted by `updated_at` desc; sortable by score and next date.
3. **Row actions**: "Mover a" state picker; "Registrar toque".
4. Empty state per filter ("Nadie en Calentando").

`/prospectos/nuevo`: the creator form (name, email, phone, country, primary
link and channels, subniches up to three, score, signals, angle, version,
source, notes, next step and date) over `createCreator`; redirects to the
new page.

## Prospecto

Data: `getCreator(id)`. The page of one creator, in two columns (stacked on
a phone).

**Header**: name, subniches, country, primary channel with followers; state
tag (large); status when not open ("Dijo que no", "Descartado: sin
respuesta"). Actions: "Mover a" (`moveState`, with next step and date),
"Registrar toque", overflow with "Editar", "Marcar perdido" (`setStatus`),
"Eliminar" (`deleteCreator`, confirms).

Left column:

1. **Línea de tiempo**: every contact, newest first; direction tag, channel,
   when, summary; demo, meeting and proposal events interleaved by date;
   state changes as thin dividers ("Pasó a Seguimiento 1").
2. **Registrar toque** (inline form): direction, channel, date and time
   (optional, defaults to now), summary, optional override of the next date.
   A note under it explains the cadence (day 3, 7, 14) the database applies.
3. **Demo**: latest demo with url, video url, status tag and dates; status
   buttons (`updateDemoStatus`); "Agregar demo" when none (`addDemo`).
4. **Llamada**: meetings with kind, date, status, outcome; "Agendar"
   (`addMeeting`), status buttons (`updateMeetingStatus`).
5. **Propuesta**: proposals with model, share or fee, status; "Nueva
   propuesta" (`addProposal`), "Aceptada" / "Rechazada" (`decideProposal`).
   Accepting shows the link to the collaboration and "Crear máquina".

Right column:

1. **Ficha**: score (large) with "base + señales" under it; signals, each
   with its source; message angle and version sent; audience notes; source;
   notes. "Editar ficha" opens the creator form (`updateCreator`).
2. **Canales**: list with platform, handle, followers, primary mark; add and
   remove (`addChannel`, `removeChannel`).
3. **Subnichos**: up to three chips; edit (`setNiches`).
4. **Máquina**: when the creator is a partner, the machine card with its
   progress, or "Crear máquina" (`createMachine` prefilled with the creator).
5. **Asistente** (later, see [Later](#later)): a dashed placeholder.

## Máquinas

Data: `listMachines()`. Header action: "Nueva máquina".

1. **Cards**, one per machine: name, face tag, creator name when the face is
   a creator, niche and product, status tag, activation date, progress bar
   from `machine_steps` (done over total) and "n de m pasos".
2. Empty state: explains the three faces and links to "Nueva máquina".

`/maquinas/nueva`: form with name, face (radio: creador, yo, avatar), creator
picker shown only for the creator face (`listPartnersWithoutMachine()`),
niche, product, activation date, notes; `createMachine`.

## Máquina

Data: `getMachine(id)`.

**Header**: name, face tag, creator link, status picker (`updateMachine`),
niche and product, activation date with days left, progress bar.

1. **Checklist by module**: one group per `module` in order, titled with the
   module's title. Each row: status mark (pending, in progress, done,
   skipped), step title, description on expand, deliverable name, done
   date, link to the deliverable when set. Row actions: status picker,
   "Agregar link", "Notas" (`updateMachineStep`).
2. **Siguiente paso**: the first pending step, pinned above the groups with
   its description and source class, so the page opens on what to do next.
3. **Módulos pendientes**: a short note listing the course modules with no
   steps yet (4 to 7), so the owner knows the checklist will grow.
4. **Notas de la máquina**: free text (`updateMachine`).

## Métricas

Data: `dashboardData()` through `metrics.ts`. Period picker: last 4, 8 or
12 weeks.

1. **Tiles**: response rate (green at or above 10 %, amber under), version A
   and version B with contacted and replied, close rate.
2. **Embudo**: horizontal bars per path state with "current" and "reached".
3. **Respuesta por canal**: table of contacted, replied, rate.
4. **Actividad semanal**: table or bars per week of sent, replies, demos,
   calls, partners.
5. **Próximos seguimientos**: the eight soonest, linking to the creator.
6. **Dinero** (hidden until a revenue exists): totals of our share, gross
   sales and expenses in COP and USD.

A footer line states the method's rule: under 10 % response rate, change one
part of the message and test it in the next batch.

## Shared pieces

- **Touch form**: direction, channel, date and time, summary, next date
  override; used from the shell, Hoy and the creator page. Posts
  `addContact`.
- **State picker**: the twelve states in order; moving forward past
  `replied` asks for nothing; moving to `discarded` asks for a reason;
  posts `moveState`.
- **State tag**: one visual per state family: queue (grey), waiting (amber),
  in conversation (blue), partner (green), discarded (red).
- **Creator link**: name with primary handle, used everywhere a creator
  appears.
- **Empty states and errors**: every list has a one-line empty state; every
  action shows the message the action returns.

## Later

- `/prospectos/[id]` assistant: a chat on the Claude API with the
  prospecting method and the creator's card as context (classify a reply,
  write the answer, the dossier and the call script).
- `/colaboraciones` in the shell once a machine is live: proposals, launches
  with the course phases, revenues with TRM.
- Course modules 4 to 7 as rows of `crm.process_steps`.
