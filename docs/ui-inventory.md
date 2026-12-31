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
- [Full catalogue](#full-catalogue)
  - [Atoms (38 exports, 29 folders)](#atoms-38-exports-29-folders)
  - [Molecules (46 exports, 39 folders)](#molecules-46-exports-39-folders)
  - [Organisms (47)](#organisms-47)
  - [Templates (9)](#templates-9)
  - [Totals](#totals)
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

Present in `iconData` and enough for every screen:

- Channels: `logo-instagram`, `logo-tiktok`, `logo-whatsapp`, `logo-linkedin`,
  `logo-x`, `logo-facebook`, `envelope`, `phone`, `globe`, `rss`.
- Navigation and sections: `calendar-blank`, `clock`, `kanban`, `table`,
  `chart-bar`, `chart-line-up`, `users`, `user-plus`, `handshake`, `rocket`,
  `target`, `flag`, `list-checks`, `sign-out`, `gear`.
- States and actions: `check-circle`, `x-circle`, `warning-circle`,
  `paper-plane-tilt`, `chat-circle`, `megaphone`, `play`.

Missing: a YouTube logo (`logo-youtube`), used by the channel list; `play`
stands in until it exists.

## Full catalogue

Every component w-ui exports on `main` (2026-12-30), by level, and whether
Wavival OS uses it. "Yes" names the screen or block; "No" means the OS has no
use for it today (it serves the sites, the blog or other products). The gaps
per level close each section.

### Atoms (38 exports, 29 folders)

| Component                                               | Used by the OS                                                   |
| ------------------------------------------------------- | ---------------------------------------------------------------- |
| `Avatar`                                                | Yes: creator header and lists, with initials                     |
| `Badge`                                                 | Yes: "Día n", "cierre", score bonus, version A/B                 |
| `StatusBadge`                                           | Yes: board state, demo, meeting, proposal and machine statuses   |
| `Button`, `IconButton`                                  | Yes: everywhere                                                  |
| `Chip`, `FilterChip`                                    | Yes: subniches, channels; state strip with counts                |
| `ChoiceChip`                                            | Yes: period picker alternative                                   |
| `Code`                                                  | Yes: import command inline                                       |
| `Divider`                                               | Yes: timeline sections, forms                                    |
| `Eyebrow`                                               | Yes: module title above each checklist                           |
| `FloatingButton`                                        | No                                                               |
| `Input`, `Textarea`, `Label`, `HelperText`, `ErrorText` | Yes: every form (through `Field` and `SchemaForm`)               |
| `Checkbox`                                              | Yes: table selection (through `DataTable`)                       |
| `Radio`                                                 | Yes: touch direction, version, face (needs `SchemaForm` support) |
| `PasswordInput`                                         | Yes: sign-in (through `SignInForm`)                              |
| `Icon`                                                  | Yes: channels, navigation, actions                               |
| `Index`, `Numeral`                                      | Yes: step numbers in the checklist; counts                       |
| `Kbd`                                                   | No                                                               |
| `List`, `Marker`                                        | Yes: step descriptions, pending modules note                     |
| `NavLink`                                               | Yes: through `Sidebar`                                           |
| `Price`                                                 | No (`Money` covers amounts)                                      |
| `ProgressBar`                                           | Yes: machine progress                                            |
| `Select`                                                | Yes: state picker, filters, forms                                |
| `Skeleton`                                              | Yes: loading rows (through `DataState`)                          |
| `Slider`                                                | No                                                               |
| `Spinner`                                               | Yes: through `DataState` and `Button` loading                    |
| `StatusDot`                                             | Yes: compact state beside names in menus                         |
| `Switch`                                                | No                                                               |
| `Tag`                                                   | Yes: subniches as removable tags (through `TagInput`)            |
| `Heading`, `Text`                                       | Yes: everywhere                                                  |
| `TextLink`                                              | Yes: creator and machine links                                   |
| `LanguageToggle`, `ThemeToggle`                         | `ThemeToggle` yes (owner menu); `LanguageToggle` no              |
| `Tooltip`, `DisabledReason`                             | Yes: disabled actions ("Después de la llamada")                  |
| `VisuallyHidden`                                        | Yes: accessible names                                            |

Atoms the OS needs and the library lacks: `Meter` (new), `logo-youtube`
(icon). Used and unchanged: 31 of 38 exports.

### Molecules (46 exports, 39 folders)

| Component                                   | Used by the OS                                             |
| ------------------------------------------- | ---------------------------------------------------------- |
| `ActionBar`                                 | Yes: creator and machine header actions                    |
| `ApprovalItem`                              | No                                                         |
| `AvatarUpload`                              | No                                                         |
| `Bento`                                     | No                                                         |
| `Breadcrumbs`                               | Yes: Prospectos > creator, Máquinas > machine              |
| `Byline`                                    | No                                                         |
| `Card`                                      | Yes: through `SectionCard` and `RecordList`                |
| `ArticleCard`, `ProductCard`, `ProjectCard` | No                                                         |
| `ChipList`, `FilterBar`                     | Yes: channel and subniche chips; state strip               |
| `CodeBlock`                                 | Yes: import dialog                                         |
| `Composer`                                  | Later: assistant                                           |
| `CookieConsent`, `CookiePreferences`        | No                                                         |
| `DataState`                                 | Yes: every list                                            |
| `DateInput`                                 | Yes: follow-up date, touch date, meeting date (needs time) |
| `Dialog`, `ConfirmDialog`                   | Yes: touch form, discard reason, delete                    |
| `Disclosure`, `Accordion`                   | Yes: step description (through `ProcessGuide`)             |
| `DropdownMenu`                              | Yes: owner menu, overflow actions                          |
| `EmptyState`                                | Yes: every list                                            |
| `Field`                                     | Yes: forms outside `SchemaForm`                            |
| `Figure`                                    | No                                                         |
| `FileUpload`                                | No (import is a command)                                   |
| `FloatingActions`                           | No                                                         |
| `Logo`                                      | Yes: sidebar brand, sign-in                                |
| `Marquee`                                   | No                                                         |
| `Meta`                                      | Yes: creator header meta line                              |
| `Money`, `MoneyInput`                       | Yes: proposals and revenues                                |
| `Notice`                                    | Yes: cadence note, pending modules, errors                 |
| `PageLoader`                                | Yes: route transitions                                     |
| `Pagination`                                | Yes: board table past 50 rows                              |
| `ProjectBrief`                              | No                                                         |
| `Quote`                                     | Yes: the reply text in Respondieron                        |
| `ResponsiveTabs`                            | Yes: creator page sections on a phone                      |
| `Row`                                       | Yes: Ficha fields, channel rows                            |
| `SearchField`                               | Yes: board search                                          |
| `SectionCard`                               | Yes: every panel                                           |
| `SectionHeader`, `PageIntro`                | Yes: Hoy sections ("1. Respondieron")                      |
| `SegmentedFilter`                           | Yes: status filter, period picker                          |
| `ShareActions`                              | No                                                         |
| `SocialLinks`                               | No                                                         |
| `Stat`                                      | Yes: tiles, score (needs `tone`)                           |
| `Stepper`                                   | Yes: sign-in steps                                         |
| `Tabs`                                      | Yes: metrics views                                         |
| `TagInput`                                  | Yes: subniches, max three                                  |
| `Toast`, `ToastRegion`                      | Yes: action outcomes                                       |

Molecules the OS needs and the library lacks: none new. Variants: `DateInput`
time of day, `Stat` tone. Used and unchanged: 32 of 46 exports.

### Organisms (47)

| Component                                                                                                                                                | Used by the OS                                                                |
| -------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `Agenda`                                                                                                                                                 | Yes: Seguimientos, Llamadas de hoy, next follow-ups                           |
| `ArticleHeader`, `AuthorCard`, `FeaturedPost`, `RelatedPosts`, `TableOfContents`, `ReadingProgress`, `Comments`, `Prose`, `MarkdownEditor`, `Newsletter` | No (publishing)                                                               |
| `BarChart`                                                                                                                                               | Yes: funnel, versions (needs horizontal)                                      |
| `CaseStudy`, `ContactBand`, `FaqSection`, `FeatureGrid`, `Hero`, `Pricing`, `ProcessSteps`, `ProductFeature`, `ProjectGrid`, `Statement`                 | No (marketing)                                                                |
| `CodeVerification`                                                                                                                                       | Yes: authenticator code, recovery code (needs `length`)                       |
| `CohortGrid`                                                                                                                                             | No                                                                            |
| `Conversation`                                                                                                                                           | Later: assistant                                                              |
| `DataTable`                                                                                                                                              | Yes: board, listos para enviar, response by channel                           |
| `DetailDialog`                                                                                                                                           | Yes: quick view of a creator from Hoy                                         |
| `FilterToolbar`                                                                                                                                          | Yes: board filters                                                            |
| `Footer`, `Navbar`, `ModuleSearch`, `NotFound`                                                                                                           | `NotFound` yes; the rest no (`AppShell` and `Sidebar`)                        |
| `Form`                                                                                                                                                   | Yes: forms outside `SchemaForm`                                               |
| `Invitation`, `SignUpForm`, `SocialSignIn`, `PasswordRecovery`                                                                                           | No (single owner, no sign-up or reset)                                        |
| `LineChart`, `Sparkline`                                                                                                                                 | Yes: weekly activity; sparkline in tiles                                      |
| `NotificationList`                                                                                                                                       | No                                                                            |
| `PageHeader`                                                                                                                                             | Yes: every page                                                               |
| `ProcessGuide`                                                                                                                                           | Yes: machine checklist (needs statuses, link, actions)                        |
| `RecordList`                                                                                                                                             | Yes: Respondieron, demos, machine cards                                       |
| `SchemaForm`                                                                                                                                             | Yes: creator, touch, demo, meeting, proposal, machine (needs radio, datetime) |
| `Sidebar`                                                                                                                                                | Yes: navigation (needs badge tone)                                            |
| `SignInForm`, `TwoFactorSetup`                                                                                                                           | Yes: `/entrar`, `/entrar/autenticador`                                        |
| `StageBoard`                                                                                                                                             | Yes: optional kanban of the board                                             |
| `StatGrid`                                                                                                                                               | Yes: Hoy strip, Métricas tiles, machine header                                |
| `Timeline`                                                                                                                                               | Yes: creator timeline                                                         |

Organisms the OS needs and the library lacks: none new. Variants: `ProcessGuide`,
`SchemaForm`, `BarChart`, `Sidebar`, `CodeVerification`. Used and unchanged:
15 of 47.

### Templates (9)

| Template                                                 | Used by the OS                                  |
| -------------------------------------------------------- | ----------------------------------------------- |
| `AppShell`                                               | Yes: every signed-in page                       |
| `AuthPanel`                                              | Yes: `/entrar*`                                 |
| `DashboardPage`                                          | Yes: Hoy, Métricas, Máquina                     |
| `ListDetailPage`                                         | Yes: Prospectos with the detail beside the list |
| `ModulePage`                                             | Yes: Prospecto, Máquinas                        |
| `ArticlePage`, `LegalPage`, `ListingPage`, `ProfilePage` | No                                              |

Templates the OS needs and the library lacks: none.

### Totals

| Level     | In w-ui | Used as is | Used with a variant | New for the OS |
| --------- | ------- | ---------- | ------------------- | -------------- |
| Atoms     | 38      | 31         | 0                   | 1 (+1 icon)    |
| Molecules | 46      | 30         | 2                   | 0              |
| Organisms | 47      | 10         | 5                   | 0              |
| Templates | 9       | 5          | 0                   | 0              |

## What the library needs

Ordered by how many screens wait on each. Everything else in the screens is
composition.

| #   | Piece                       | Kind    | Level    | Props and states                                                                                                                                                                            | Used in                                        | Built in               |
| --- | --------------------------- | ------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- | ---------------------- |
| 1   | Time of day in forms        | variant | molecule | `DateInput` gains an optional `time` (`HH:MM`, step 5 min) or a `TimeInput` atom beside it; `SchemaForm` gains `kind: 'datetime'` and `'time'`, Colombia time stated in the helper text     | Touch form, meeting form, "Fecha próximo paso" | `6c463ddd`, `4d2ba6da` |
| 2   | `Meter`                     | new     | atom     | `value`, `min`, `max`, `label`, `valueText`; three zones (under, inside, over the window) with tones `warning`, `success`, `danger`; read as `role="meter"` with `aria-valuemin/max/now`    | Hoy: sent today per channel against 20 to 30   | `00ec71b1`             |
| 3   | `ProcessGuide` step status  | variant | organism | `done?: boolean` becomes `status?: 'pending' \| 'in_progress' \| 'done' \| 'skipped'` (boolean kept as sugar), `onStatusChange(stepId, status)`, per step `actions?: ReactNode` and `link?` | Máquina: the course checklist                  | `02268c03`             |
| 4   | Radio group in `SchemaForm` | variant | organism | `kind: 'radio'` with `options` and an optional `inline` layout, rendered with the existing `Radio` atom                                                                                     | Touch direction, message version, machine face | `4d2ba6da`             |
| 5   | Horizontal bars             | variant | organism | `BarChart` gains `orientation: 'horizontal'`; category labels on the left, values at the end of each bar                                                                                    | Métricas: funnel                               | `73425dd6`             |
| 6   | `Stat` tone                 | variant | molecule | `tone?: 'success' \| 'warning' \| 'danger'` colouring the value, as `trend` already does for direction                                                                                      | Hoy strip, Métricas tiles                      | `f807fb03`             |
| 7   | `Sidebar` badge tone        | variant | organism | item `badgeTone?: StatusTone`, so the Hoy count turns danger when a reply waits                                                                                                             | Shell                                          | `d415b44c`             |
| 8   | Longer verification codes   | variant | organism | `CodeVerification` gains `length` (default 6) and `alphanumeric`, for Supabase recovery codes                                                                                               | `/entrar/codigo`                               | `1cf10cac`             |
| 9   | `logo-youtube` icon         | new     | icon     | Phosphor `youtube-logo`, same weight as the other logos                                                                                                                                     | Channel lists                                  | `d426c67f`             |

All nine are built and pushed to `feature/app-improvements` of `lumina-w/luminaw`
(folder `ui/`), not merged or released yet. A step link that leaves the site
takes `externalLabel`, the icon is `brandIcons.youtube`, and `helper` is
required in the `time` and `datetime` kinds, to state Colombia time.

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
