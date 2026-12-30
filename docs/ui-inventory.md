# UI inventory: wavival-os against w-ui

What every block of [docs/screens.md](/docs/screens.md) is built from, checked
against `@lumina-w/w-ui` as it stands on 2026-12-30: release `v3.10.0` (the
tag holds the data and workflow organisms) and `main` one commit past it.
This repository pins `3.9.2`, which has none of the organisms below, so the
first step of the screens is the bump to `3.10.0`.

The rule of the agent standard applies: the product composes library pieces
and never writes a look-alike. "Composition" below means the product arranges
existing pieces; "variant" means the library needs a prop or a state it does
not have; "new" means a component the library does not have. Variants and
new pieces go to the library as issues, with the detail of
[What the library needs](#what-the-library-needs), before any screen uses them.

## Contents

<!-- toc -->

- [Shell and sign-in](#shell-and-sign-in)
- [Hoy](#hoy)
- [Prospectos and Prospecto](#prospectos-and-prospecto)
- [Máquinas and Máquina](#máquinas-and-máquina)
- [Métricas](#métricas)
- [Icons](#icons)
- [What the library needs](#what-the-library-needs)
- [Compositions the product owns](#compositions-the-product-owns)

<!-- tocstop -->

## Shell and sign-in

| Block                    | w-ui piece                                                | Since  | Fit                                                    |
| ------------------------ | --------------------------------------------------------- | ------ | ------------------------------------------------------ |
| Page skeleton            | `AppShell` (sidebar, header, notices, children)           | 3.10.0 | Complete                                               |
| Side navigation          | `Sidebar` with `groups`, `badge` per item, `home`, footer | 3.9.x  | `badge` is a plain string; a danger tone is a variant  |
| Page header              | `PageHeader` (title, description, meta, actions, stats)   | 3.10.0 | Complete                                               |
| Owner menu               | `DropdownMenu` with `identity`                            | 3.9.x  | Complete                                               |
| Toasts                   | `ToastRegion`, `useToasts`                                | 3.9.x  | Complete                                               |
| Loading, error, empty    | `DataState`, `EmptyState`, `Notice`, `Skeleton`           | 3.10.0 | Complete                                               |
| Sign-in, step 1          | `AuthPanel` + `SignInForm`                                | 3.10.0 | Complete; no `onForgotPassword` (no reset in this app) |
| Authenticator, enrolment | `TwoFactorSetup`, then `CodeVerification`                 | 3.10.0 | Complete                                               |
| Recovery code            | `CodeVerification` with the authenticator variant off     | 3.10.0 | Recovery codes are longer than six digits: variant     |

## Hoy

| Block                          | w-ui piece                                              | Since  | Fit                                                                |
| ------------------------------ | ------------------------------------------------------- | ------ | ------------------------------------------------------------------ |
| Header strip of four figures   | `StatGrid` of `Stat` (`size="sm"`, `note`)              | 3.10.0 | Tone by threshold: a `StatusBadge` in `note` works; `tone` variant |
| Sent today against 20 to 30    | none: a value inside a window with three zones          |        | New: `Meter`                                                       |
| "Cerrar secuencias del día 14" | `Button` with `loading`, outcome in a toast             | 3.9.x  | Complete                                                           |
| Respondieron                   | `RecordList` (`rows`) with `badges`, `meta`, `actions`  | 3.10.0 | Complete; the reply text goes in `description`                     |
| Seguimientos by day            | `Agenda` (days, items with `tone`, `status`, `actions`) | 3.10.0 | Complete; "Día 7" and "cierre" are a `Badge` in `status`           |
| Demos por construir            | `RecordList` with one action                            | 3.10.0 | Complete                                                           |
| Llamadas de hoy                | `Agenda` with one day                                   | 3.10.0 | Complete                                                           |
| Listos para enviar             | `DataTable` with `rowActions`                           | 3.10.0 | Complete; the one-click "Enviado" is a `Button` with `loading`     |
| Touch form (global and inline) | `Dialog` + `SchemaForm`                                 | 3.10.0 | Direction as radio: variant; date and time of the touch: variant   |

## Prospectos and Prospecto

| Block                     | w-ui piece                                                                 | Since  | Fit                                                               |
| ------------------------- | -------------------------------------------------------------------------- | ------ | ----------------------------------------------------------------- |
| State strip with counts   | `FilterToolbar` holding `FilterChip` with `count` and `SearchField`        | 3.10.0 | Complete; twelve chips wrap below `sm`                            |
| Status filter             | `SegmentedFilter` or `Select`                                              | 3.9.x  | Complete                                                          |
| Board table               | `DataTable` (sort, `primary` column, row actions, stacked rows)            | 3.10.0 | Complete; name with handle under it is a cell composition         |
| Optional kanban view      | `StageBoard` (move menu per card)                                          | 3.10.0 | Complete; `onMove` calls `moveState`                              |
| Import dialog             | `Dialog` + `CodeBlock` (copy button)                                       | 3.9.x  | Complete                                                          |
| State tag                 | `StatusBadge` (five tones)                                                 | 3.9.x  | Complete; the state family to tone map lives in the product       |
| Score with breakdown      | `Stat` (`size="sm"`, `note` "base 72 + señales 20")                        | 3.9.x  | Complete                                                          |
| Creator header            | `PageHeader` with `meta` (chips) and `actions` (`ActionBar`)               | 3.10.0 | Complete                                                          |
| "Mover a" with reason     | `Select` in a `Dialog` when the target is `discarded`                      | 3.9.x  | Complete                                                          |
| Timeline                  | `Timeline` (time, actor, icon, tone per item)                              | 3.10.0 | Complete; state changes are neutral items                         |
| Ficha, Canales, Subnichos | `SectionCard` with `Row`s, `Chip`s, `TagInput` (`max={3}`)                 | 3.10.0 | Complete                                                          |
| Creator form              | `SchemaForm` (text, email, tel, url, number, select, textarea, date, tags) | 3.10.0 | Complete for the creator; version A/B as radio: variant           |
| Demo, Llamada, Propuesta  | `SectionCard` + `RecordList` + `Dialog` forms                              | 3.10.0 | Meeting at a time of day: variant (time input)                    |
| Money in a proposal       | `MoneyInput`, `Money`                                                      | 3.10.0 | Complete (COP without decimals, equivalent in the other currency) |
| Delete with confirmation  | `Dialog`                                                                   | 3.9.x  | Complete                                                          |
| Avatar of a creator       | `Avatar` with initials                                                     | 3.9.x  | Complete                                                          |

## Máquinas and Máquina

| Block                | w-ui piece                                                       | Since  | Fit                                                         |
| -------------------- | ---------------------------------------------------------------- | ------ | ----------------------------------------------------------- |
| Machine cards        | `RecordList` (`cards`) with `media` = `ProgressBar`              | 3.10.0 | Complete; "5 de 15 pasos" is `Text` beside the bar          |
| New machine form     | `SchemaForm`; face as three options                              | 3.10.0 | Face as radio: variant (a `Select` works meanwhile)         |
| Machine header       | `PageHeader` with `stats` (`StatGrid`) and `actions`             | 3.10.0 | Complete                                                    |
| Next step pinned     | `SectionCard` with a `Notice`                                    | 3.10.0 | Complete                                                    |
| Checklist per module | `ProcessGuide` (progress on top, step content in a `Disclosure`) | 3.10.0 | Four statuses, deliverable link and notes per step: variant |
| Pending modules note | `Notice`                                                         | 3.9.x  | Complete                                                    |

## Métricas

| Block               | w-ui piece                              | Since  | Fit                                                       |
| ------------------- | --------------------------------------- | ------ | --------------------------------------------------------- |
| Tiles               | `StatGrid`                              | 3.10.0 | Complete; threshold tone as above                         |
| Funnel              | `BarChart`                              | 3.10.0 | Vertical only; a horizontal funnel is a variant           |
| Response by channel | `DataTable`                             | 3.10.0 | Complete                                                  |
| Weekly activity     | `LineChart` (five series) or `BarChart` | 3.10.0 | Complete; chart colours `chart-1` to `chart-5` cover five |
| Response by version | two `Stat`s or a `BarChart` of two bars | 3.10.0 | Complete                                                  |
| Next follow-ups     | `Agenda`                                | 3.10.0 | Complete                                                  |
| Money (later)       | `Money`, `Stat`                         | 3.10.0 | Complete                                                  |
| Period picker       | `SegmentedFilter`                       | 3.9.x  | Complete                                                  |

## Icons

Present in `iconData` and enough for every screen: `logo-instagram`,
`logo-tiktok`, `logo-whatsapp`, `logo-linkedin`, `logo-x`, `logo-facebook`,
`envelope`, `phone`, `globe`, `rss` (podcast and newsletter), `calendar-blank`,
`clock`, `kanban`, `table`, `chart-bar`, `chart-line-up`, `users`, `user-plus`,
`handshake`, `rocket`, `target`, `flag`, `check-circle`, `x-circle`,
`warning-circle`, `paper-plane-tilt`, `chat-circle`, `megaphone`, `play`,
`list-checks`, `sign-out`, `gear`. Missing: a YouTube logo (`logo-youtube`),
used by the channel list; `play` stands in until it exists.

## What the library needs

Ordered by how many screens wait on each. Everything else in the screens is
composition.

| #   | Piece                       | Kind    | Level    | Props and states                                                                                                                                                                            | Used in                                        |
| --- | --------------------------- | ------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| 1   | Time of day in forms        | variant | molecule | `DateInput` gains an optional `time` (`HH:MM`, step 5 min) or a `TimeInput` atom beside it; `SchemaForm` gains `kind: 'datetime'` and `'time'`, Colombia time stated in the helper text     | Touch form, meeting form, "Fecha próximo paso" |
| 2   | `Meter`                     | new     | atom     | `value`, `min`, `max`, `label`, `valueText`; three zones (under, inside, over the window) with tones `warning`, `success`, `danger`; read as `role="meter"` with `aria-valuemin/max/now`    | Hoy: sent today per channel against 20 to 30   |
| 3   | `ProcessGuide` step status  | variant | organism | `done?: boolean` becomes `status?: 'pending' \| 'in_progress' \| 'done' \| 'skipped'` (boolean kept as sugar), `onStatusChange(stepId, status)`, per step `actions?: ReactNode` and `link?` | Máquina: the course checklist                  |
| 4   | Radio group in `SchemaForm` | variant | organism | `kind: 'radio'` with `options` and an optional `inline` layout, rendered with the existing `Radio` atom                                                                                     | Touch direction, message version, machine face |
| 5   | Horizontal bars             | variant | organism | `BarChart` gains `orientation: 'horizontal'`; category labels on the left, values at the end of each bar                                                                                    | Métricas: funnel                               |
| 6   | `Stat` tone                 | variant | molecule | `tone?: 'success' \| 'warning' \| 'danger'` colouring the value, as `trend` already does for direction                                                                                      | Hoy strip, Métricas tiles                      |
| 7   | `Sidebar` badge tone        | variant | organism | item `badgeTone?: StatusTone`, so the Hoy count turns danger when a reply waits                                                                                                             | Shell                                          |
| 8   | Longer verification codes   | variant | organism | `CodeVerification` gains `length` (default 6) and `alphanumeric`, for Supabase recovery codes                                                                                               | `/entrar/codigo`                               |
| 9   | `logo-youtube` icon         | new     | icon     | Phosphor `youtube-logo`, same weight as the other logos                                                                                                                                     | Channel lists                                  |

Numbers 1 to 4 block a screen each (Hoy, Máquina, the touch form); 5 to 9
have a working composition meanwhile (vertical bars, a `StatusBadge` in
`note`, a plain badge, a `PasswordInput`-less text field, the `play` icon).

## Compositions the product owns

Built in `src/app/` from library pieces only, named here so they are written
once and reused:

- `CreatorLink`: name with the primary handle under it (`TextLink` + `Text`),
  used in every table, list and agenda item.
- `StateBadge`: `StatusBadge` with the state family to tone map (queue
  neutral, waiting warning, conversation info, partner success, discarded
  danger) and the Spanish label from `domain.ts`.
- `ScoreStat`: `Stat` with the base and the signal bonus in `note`.
- `SequenceBadge`: `Badge` "Día n" with `danger` from day 14.
- `TouchDialog`: `Dialog` + `SchemaForm` posting `addContact`, prefilled by
  the caller (creator, direction, channel).
- `MoveStateMenu`: `Select` of the twelve states; opens a `Dialog` for the
  reason when the target is `discarded`.
- `MachineProgress`: `ProgressBar` with "n de m pasos" beside it.
- `ChannelIcon`: platform to icon map.

A composition that starts needing its own CSS is a signal that the piece
belongs in the library: it goes to the table above instead.
