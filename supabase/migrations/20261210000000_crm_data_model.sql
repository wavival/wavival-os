-- CRM data model of Wavival OS: creators from first prospection to the
-- collaboration and its launches. The stages follow the Socio Invisible
-- commercial process and execution methodology (docs/domain.md). Every table
-- is reachable only by the owner signed in with both factors.

create schema if not exists crm;
grant usage on schema crm to authenticated;

-- Commercial process, in order.
create type crm.commercial_stage as enum (
  'prospecting',
  'qualification',
  'first_contact',
  'follow_up',
  'loom_proposal',
  'discovery_meeting',
  'scope_definition',
  'agreement',
  'onboarding'
);

create type crm.creator_status as enum ('open', 'won', 'lost', 'discarded');

-- Project execution, in order.
create type crm.project_phase as enum (
  'audience_research',
  'offer',
  'narrative',
  'warm_up',
  'acquisition',
  'sales_presentation',
  'conversion',
  'analysis'
);

create type crm.platform as enum (
  'instagram',
  'youtube',
  'tiktok',
  'x',
  'linkedin',
  'facebook',
  'podcast',
  'newsletter',
  'website',
  'other'
);

create type crm.contact_channel as enum (
  'instagram_dm',
  'email',
  'whatsapp',
  'linkedin',
  'tiktok_dm',
  'x_dm',
  'phone',
  'other'
);

create type crm.contact_direction as enum ('outbound', 'inbound');
create type crm.loom_status as enum ('draft', 'sent', 'viewed', 'replied');
create type crm.meeting_kind as enum ('discovery', 'scope', 'follow_up', 'other');
create type crm.meeting_status as enum ('scheduled', 'held', 'no_show', 'cancelled');
create type crm.collaboration_model as enum ('revenue_share', 'fixed_fee', 'hybrid');
create type crm.proposal_status as enum ('draft', 'sent', 'accepted', 'rejected');
create type crm.collaboration_status as enum (
  'onboarding',
  'active',
  'paused',
  'finished',
  'cancelled'
);
create type crm.launch_status as enum ('planned', 'in_progress', 'finished', 'cancelled');
create type crm.currency as enum ('USD', 'COP');
create type crm.revenue_kind as enum ('gross_sales', 'our_share', 'expense');

-- The owner with both factors: the only account that reads or writes the CRM.
create function crm.is_owner() returns boolean
language sql stable
set search_path = ''
as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'owner'
     and coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
$$;

create function crm.touch_updated_at() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create table crm.creators (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 200),
  email text check (email is null or email ~ '^[^\s@]+@[^\s@]+$'),
  phone text check (phone is null or length(phone) <= 40),
  country text check (country is null or country ~ '^[A-Z]{2}$'),
  stage crm.commercial_stage not null default 'prospecting',
  status crm.creator_status not null default 'open',
  status_reason text,
  -- Qualification: how well the creator fits a collaboration, 1 to 5.
  fit_score smallint check (fit_score between 1 and 5),
  audience_notes text,
  source text,
  next_follow_up_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table crm.creator_channels (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references crm.creators (id) on delete cascade,
  platform crm.platform not null,
  handle text not null check (length(trim(handle)) between 1 and 200),
  url text check (url is null or url ~ '^https?://'),
  followers integer check (followers >= 0),
  is_primary boolean not null default false,
  unique (creator_id, platform, handle)
);
create unique index creator_channels_one_primary
  on crm.creator_channels (creator_id) where is_primary;

create table crm.niches (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) between 1 and 100)
);

-- A creator works in at most three subniches.
create table crm.creator_niches (
  creator_id uuid not null references crm.creators (id) on delete cascade,
  niche_id uuid not null references crm.niches (id) on delete restrict,
  primary key (creator_id, niche_id)
);

create function crm.limit_creator_niches() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from crm.creator_niches where creator_id = new.creator_id) >= 3 then
    raise exception 'A creator has at most 3 subniches.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger creator_niches_limit
  before insert on crm.creator_niches
  for each row execute function crm.limit_creator_niches();

-- Every stage change, for the funnel and conversion times of the dashboard.
create table crm.stage_changes (
  id bigint generated always as identity primary key,
  creator_id uuid not null references crm.creators (id) on delete cascade,
  from_stage crm.commercial_stage,
  to_stage crm.commercial_stage not null,
  changed_at timestamptz not null default now()
);
create index stage_changes_creator on crm.stage_changes (creator_id, changed_at);

-- security definer: the owner cannot write stage_changes, only this trigger.
create function crm.record_stage_change() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into crm.stage_changes (creator_id, from_stage, to_stage)
    values (new.id, null, new.stage);
  elsif new.stage is distinct from old.stage then
    insert into crm.stage_changes (creator_id, from_stage, to_stage)
    values (new.id, old.stage, new.stage);
  end if;
  return new;
end;
$$;

create trigger creators_updated_at
  before update on crm.creators
  for each row execute function crm.touch_updated_at();

create trigger creators_stage_history
  after insert or update of stage on crm.creators
  for each row execute function crm.record_stage_change();

-- Every touch with a creator: first contact, follow-ups and their replies.
create table crm.contacts (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references crm.creators (id) on delete cascade,
  channel crm.contact_channel not null,
  direction crm.contact_direction not null,
  occurred_at timestamptz not null default now(),
  summary text not null check (length(trim(summary)) between 1 and 4000)
);
create index contacts_creator on crm.contacts (creator_id, occurred_at);

-- After ten outbound contacts in a row with no reply, an open prospect is
-- discarded. A reply (inbound contact) resets the count.
create function crm.discard_after_unanswered_contacts() returns trigger
language plpgsql
set search_path = ''
as $$
declare
  unanswered integer;
begin
  if new.direction <> 'outbound' then
    return new;
  end if;
  select count(*) into unanswered
  from crm.contacts c
  where c.creator_id = new.creator_id
    and c.direction = 'outbound'
    and c.occurred_at > coalesce(
      (select max(i.occurred_at) from crm.contacts i
       where i.creator_id = new.creator_id and i.direction = 'inbound'),
      '-infinity'::timestamptz);
  if unanswered >= 10 then
    update crm.creators
    set status = 'discarded', status_reason = 'no_reply', next_follow_up_at = null
    where id = new.creator_id and status = 'open';
  end if;
  return new;
end;
$$;

create trigger contacts_discard_unanswered
  after insert on crm.contacts
  for each row execute function crm.discard_after_unanswered_contacts();

create table crm.looms (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references crm.creators (id) on delete cascade,
  url text not null check (url ~ '^https://'),
  status crm.loom_status not null default 'draft',
  sent_at timestamptz,
  viewed_at timestamptz,
  notes text,
  created_at timestamptz not null default now()
);
create index looms_creator on crm.looms (creator_id);

create table crm.meetings (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references crm.creators (id) on delete cascade,
  kind crm.meeting_kind not null default 'discovery',
  status crm.meeting_status not null default 'scheduled',
  scheduled_at timestamptz not null,
  duration_minutes smallint check (duration_minutes between 1 and 600),
  notes text,
  outcome text,
  created_at timestamptz not null default now()
);
create index meetings_creator on crm.meetings (creator_id, scheduled_at);

-- Amounts carry their currency and the official TRM (COP per USD) of the
-- transaction's day, frozen on the row.
create table crm.proposals (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references crm.creators (id) on delete cascade,
  model crm.collaboration_model not null,
  revenue_share_percent numeric(5, 2) check (revenue_share_percent > 0 and revenue_share_percent <= 100),
  fixed_fee numeric(14, 2) check (fixed_fee >= 0),
  currency crm.currency,
  trm numeric(12, 2) check (trm > 0),
  status crm.proposal_status not null default 'draft',
  sent_at timestamptz,
  decided_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  check (model = 'fixed_fee' or revenue_share_percent is not null),
  check (model = 'revenue_share' or (fixed_fee is not null and currency is not null and trm is not null))
);
create index proposals_creator on crm.proposals (creator_id);

create table crm.collaborations (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references crm.creators (id) on delete restrict,
  proposal_id uuid references crm.proposals (id) on delete set null,
  status crm.collaboration_status not null default 'onboarding',
  phase crm.project_phase not null default 'audience_research',
  started_on date not null default current_date,
  ended_on date check (ended_on >= started_on),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index collaborations_creator on crm.collaborations (creator_id);

create trigger collaborations_updated_at
  before update on crm.collaborations
  for each row execute function crm.touch_updated_at();

create table crm.launches (
  id uuid primary key default gen_random_uuid(),
  collaboration_id uuid not null references crm.collaborations (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 200),
  phase crm.project_phase not null default 'audience_research',
  status crm.launch_status not null default 'planned',
  starts_on date,
  ends_on date check (ends_on >= starts_on),
  notes text,
  created_at timestamptz not null default now()
);
create index launches_collaboration on crm.launches (collaboration_id);

create table crm.revenues (
  id uuid primary key default gen_random_uuid(),
  collaboration_id uuid not null references crm.collaborations (id) on delete cascade,
  launch_id uuid references crm.launches (id) on delete set null,
  kind crm.revenue_kind not null,
  occurred_on date not null,
  amount numeric(14, 2) not null check (amount >= 0),
  currency crm.currency not null,
  trm numeric(12, 2) not null check (trm > 0),
  notes text,
  created_at timestamptz not null default now()
);
create index revenues_collaboration on crm.revenues (collaboration_id, occurred_on);

-- Owner-only access on every table.
do $$
declare
  t text;
begin
  foreach t in array array[
    'creators', 'creator_channels', 'niches', 'creator_niches', 'stage_changes',
    'contacts', 'looms', 'meetings', 'proposals', 'collaborations', 'launches', 'revenues'
  ] loop
    execute format('alter table crm.%I enable row level security', t);
    execute format('alter table crm.%I force row level security', t);
    execute format(
      'create policy owner_all on crm.%I for all to authenticated using (crm.is_owner()) with check (crm.is_owner())',
      t);
    execute format('grant select, insert, update, delete on crm.%I to authenticated', t);
  end loop;
end;
$$;

-- stage_changes is written only by its trigger.
revoke insert, update, delete on crm.stage_changes from authenticated;
grant execute on function crm.is_owner() to authenticated;
