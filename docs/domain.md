# Domain: Socio Invisible

What Wavival OS models: the scope of Socio Invisible, its commercial process
and its execution methodology. It consolidates the program methodology, the
prospecting strategy and the strategic collaboration presentation. The
Spanish labels the app shows live in `src/lib/crm/domain.ts`; the values in
`supabase/migrations/`.

## Contents

<!-- toc -->

- [Business model](#business-model)
- [Scope](#scope)
- [Commercial process](#commercial-process)
- [Project execution](#project-execution)
- [Rules](#rules)

<!-- tocstop -->

## Business model

A strategic collaboration, not the sale of separate services. The creator
brings knowledge, methodology, authority and community; Socio Invisible
brings the commercial strategy and the coordination of the launch. Software
development, artificial intelligence and automations are not part of the main
commercial offer.

## Scope

- Market and audience research.
- Identification and validation of commercial opportunities.
- Creation or optimization of irresistible offers.
- Positioning and unique mechanism.
- Strategic narrative and copywriting.
- Content strategy and warm-up.
- Prospect acquisition.
- Planning and coordination of digital launches.
- Conversion strategy and commercial follow-up.
- Results analysis and optimization.

## Commercial process

A creator moves through these stages, in order (`crm.commercial_stage`).
Every change is recorded in `crm.stage_changes`.

| Value               | Stage                                      | Recorded in                                                  |
| ------------------- | ------------------------------------------ | ------------------------------------------------------------ |
| `prospecting`       | Prospecting and identification of creators | `crm.creators`, `crm.creator_channels`, `crm.creator_niches` |
| `qualification`     | Research and qualification of the prospect | `crm.creators.fit_score`, `audience_notes`                   |
| `first_contact`     | Personalized first contact                 | `crm.contacts`                                               |
| `follow_up`         | Commercial follow-up                       | `crm.contacts`                                               |
| `loom_proposal`     | Strategic proposal presented in a Loom     | `crm.looms`                                                  |
| `discovery_meeting` | Discovery and diagnosis meeting            | `crm.meetings`                                               |
| `scope_definition`  | Scope and collaboration model              | `crm.proposals`                                              |
| `agreement`         | Agreement and formalization                | `crm.proposals`                                              |
| `onboarding`        | Onboarding of the creator into the project | `crm.collaborations`                                         |

Besides its stage, a creator has a status (`crm.creator_status`): `open`
while in the process, `won` once the collaboration is closed, `lost` or
`discarded`.

## Project execution

A collaboration, and each of its launches, goes through these phases
(`crm.project_phase`):

| Value                | Phase                                 |
| -------------------- | ------------------------------------- |
| `audience_research`  | Audience research and validation      |
| `offer`              | Creation or optimization of the offer |
| `narrative`          | Strategic narrative                   |
| `warm_up`            | Warm-up                               |
| `acquisition`        | Acquisition                           |
| `sales_presentation` | Sales presentation                    |
| `conversion`         | Conversion and closing                |
| `analysis`           | Analysis and optimization             |

## Rules

- A creator works in at most three subniches.
- After ten outbound contacts in a row with no reply, an open prospect is
  discarded (`status_reason = 'no_reply'`). A reply resets the count.
- Amounts (`crm.proposals`, `crm.revenues`) carry their currency (`USD` or
  `COP`) and the official TRM (COP per USD) of the transaction's day, frozen
  on the row.
- Only the owner, signed in with both factors, reads or writes any of it
  (row level security on every table).
