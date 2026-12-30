# Domain: Socio Invisible

What Wavival OS models: the prospecting of experts (creators), the sales
machine built with each of them, and the course methodology that drives both.
The Spanish labels the app shows live in `src/lib/crm/domain.ts`; the values in
`supabase/migrations/`.

## Contents

<!-- toc -->

- [Business model](#business-model)
- [Prospecting](#prospecting)
  - [Board states](#board-states)
  - [Touches and the follow-up cadence](#touches-and-the-follow-up-cadence)
  - [Score and signals](#score-and-signals)
  - [Demo page](#demo-page)
  - [Daily routine](#daily-routine)
- [Machines](#machines)
- [The course as data](#the-course-as-data)
- [After the first partner](#after-the-first-partner)
- [Rules](#rules)

<!-- tocstop -->

## Business model

A sales machine is a video sales letter (VSL) with its funnel (ad, VSL page,
checkout, delivery) that sells one digital product every day. Every machine
has a face: an expert creator who partners with the owner, the owner herself,
or an AI avatar. With a creator the owner writes the VSL, runs the ads and
both split the revenue (usually 50/50); the creator brings knowledge,
results and the face, not an audience.

The prospecting of creators follows module 2, path 3 of the Socio Invisible
academy (a creator in 14 days). Writing the VSL follows module 3. Recording,
the product, going live and the weekly maintenance (modules 4 to 7) arrive
as the owner finishes those classes.

## Prospecting

A creator is a row of `crm.creators` from the moment the owner finds them.
The board the methodology prescribes maps onto these columns:

| Board column       | Column                                                 |
| ------------------ | ------------------------------------------------------ |
| Nombre             | `name`                                                 |
| Link principal     | `creator_channels` with `is_primary`                   |
| Canales            | `creator_channels`                                     |
| Puntaje            | `score` (0 to 130)                                     |
| Señales            | `signals`                                              |
| Ángulo del mensaje | `message_angle`, `message_version` (`A` or `B`)        |
| Estado             | `state`                                                |
| Fecha 1er contacto | `first_contact_at` (set by the first outbound contact) |
| Próximo paso       | `next_step`                                            |
| Fecha próximo paso | `next_follow_up_at`                                    |
| Link página demo   | `demos` (latest `url`)                                 |
| Notas              | `notes`, `audience_notes`                              |

### Board states

`crm.pipeline_state`, in order. Every change is recorded in
`crm.state_changes`.

| Value            | State             | Set by                                |
| ---------------- | ----------------- | ------------------------------------- |
| `to_study`       | Por estudiar      | Default on creation                   |
| `warming`        | Calentando        | The owner                             |
| `ready_to_send`  | Listo para enviar | The owner                             |
| `sent`           | Enviado           | First outbound contact                |
| `follow_up_1`    | Seguimiento 1     | Second outbound contact with no reply |
| `follow_up_2`    | Seguimiento 2     | Third outbound contact with no reply  |
| `replied`        | Respondió         | Any inbound contact                   |
| `demo_sent`      | Demo enviada      | A demo marked as sent                 |
| `call_scheduled` | Llamada agendada  | A meeting scheduled                   |
| `proposal_sent`  | Propuesta enviada | A proposal marked as sent             |
| `partner`        | Socio             | An accepted proposal                  |
| `discarded`      | Descartado        | Day 14 with no reply, or the owner    |

`status` (`crm.creator_status`) summarizes the outcome: `open` while the
creator is in the process, `won` with `partner`, `discarded` with
`discarded`, `lost` when the creator said no. The database keeps it in step
with the state.

### Touches and the follow-up cadence

Every message sent or received is a row of `crm.contacts` (`outbound` or
`inbound`). The first outbound contact of a creator opens a sequence; a reply
closes it. Within a sequence the database schedules the next touch from the
first message, as the methodology prescribes:

| Outbound contact in the sequence | State after it | Next follow-up                  |
| -------------------------------- | -------------- | ------------------------------- |
| 1st                              | `sent`         | Day 3                           |
| 2nd                              | `follow_up_1`  | Day 7                           |
| 3rd                              | `follow_up_2`  | Day 14                          |
| 4th, or day 14 with no reply     | `discarded`    | None (`status_reason` no_reply) |

A reply moves the creator to `replied`, clears the follow-up date and ends
the sequence; the next outbound contact starts a new one. The owner can
always set the date and the state by hand. `crm.discard_unanswered()` applies
the day-14 rule to every open creator; the Today page runs it.

### Score and signals

`score` is the base qualification (0 to 100: demonstrable knowledge, client
results, enough public content, no funnel or a weak one, good on camera,
reachable, VSLs already running in the niche) plus up to 30 points of
signals that the creator is ready now (pays ads without a VSL, just launched
or sells by hand, says they want to scale, is hiring marketing). Below 60 the
creator is discarded. `signals` keeps the signals found, each with its source.

### Demo page

When a creator replies with interest, the owner builds a personalized demo
page (a published HTML page, with an optional personalized video) that sells
the opportunity and asks for a 20-minute call. `crm.demos` holds its `url`,
optional `video_url` and status (`draft`, `sent`, `viewed`, `replied`).
Marking a demo as sent moves the creator to `demo_sent`.

### Daily routine

The Today page lists, in this order: creators that replied and have no
outbound contact after the reply, follow-ups due today or overdue, demos to
build, calls of the day, and the count of new outbound contacts sent today
per channel against the cap of 20 to 30. The owner sends every message by
hand; the system never sends one.

## Machines

`crm.machines` is the sales machine built once a face exists:

| Column             | Meaning                                               |
| ------------------ | ----------------------------------------------------- |
| `face`             | `creator`, `self` or `avatar` (`crm.face`)            |
| `creator_id`       | The partner, required when the face is a creator      |
| `collaboration_id` | The commercial agreement behind it, once there is one |
| `status`           | `planning`, `building`, `live`, `paused`, `closed`    |
| `niche`, `product` | What it sells                                         |
| `activation_on`    | The day the owner committed to have it live           |

A creator reaches `partner` and gets a machine with face `creator`. The
owner's own machine has face `self` and no creator. An avatar machine is
modelled but not planned for now.

## The course as data

The academy's methodology is stored, not coded, so new modules land as rows:

- `crm.process_steps`: the template. One row per task of the course, with
  its module, position, title, what it produces (`deliverable`), the faces it
  applies to and the class it comes from.
- `crm.machine_steps`: the checklist of one machine. Created by the database
  when the machine is created, from the template rows whose `faces` include
  the machine's face. Each holds a status (`pending`, `in_progress`, `done`,
  `skipped`), the link to the deliverable and notes.

The seed covers what the owner has studied: module 2, path 2 (the owner as
the face: topic, minimum authority, camera plan), module 2, path 3 after the
agreement (the creator's contract and story material), and module 3 (niche,
audience, offer, mechanism, story, lead, full script and review). Modules 4
to 7 are added with new rows when their classes are studied.

Prospecting itself (module 2, path 3, days 0 to 14) is not a checklist: it
is the board above.

## After the first partner

`crm.proposals`, `crm.collaborations`, `crm.launches` and `crm.revenues`
model the commercial agreement and its money, with amounts in USD or COP and
the official TRM of the day frozen per row. They stay as modelled and get
screens once the first machine is live.

## Rules

- A creator works in at most three subniches.
- The owner sends every message. The system schedules, never sends.
- At most 20 to 30 new outbound contacts per channel per day.
- A creator with no reply by day 14 of a sequence is discarded
  (`status_reason = 'no_reply'`). A reply resets the sequence.
- Amounts carry their currency and the TRM of the transaction's day.
- Only the owner, signed in with both factors, reads or writes any of it
  (row level security on every table).
- No personal data of prospects or creators enters the repository.
