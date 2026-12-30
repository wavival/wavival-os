-- Aligns the CRM with the prospecting board of the Socio Invisible method
-- (docs/domain.md, "Prospecting"): the twelve board states replace the nine
-- commercial stages, the creator carries its score, signals and message
-- angle, touches schedule the day 3, 7 and 14 follow-ups and discard on day
-- 14, and the Loom becomes the demo page. Nothing has been deployed yet, so
-- the old columns are dropped instead of kept.

-- Board states, in order.
create type crm.pipeline_state as enum (
  'to_study',
  'warming',
  'ready_to_send',
  'sent',
  'follow_up_1',
  'follow_up_2',
  'replied',
  'demo_sent',
  'call_scheduled',
  'proposal_sent',
  'partner',
  'discarded'
);

-- The first message is written in two versions with different angles.
create type crm.message_version as enum ('A', 'B');

alter type crm.loom_status rename to demo_status;

alter table crm.creators
  add column state crm.pipeline_state not null default 'to_study',
  -- Qualification: 0 to 100 base points plus up to 30 points of signals.
  add column score smallint check (score between 0 and 130),
  add column signals text,
  add column message_angle text,
  add column message_version crm.message_version,
  add column first_contact_at timestamptz,
  add column next_step text;

update crm.creators set state = case stage
  when 'prospecting' then 'to_study'::crm.pipeline_state
  when 'qualification' then 'ready_to_send'
  when 'first_contact' then 'sent'
  when 'follow_up' then 'follow_up_1'
  when 'loom_proposal' then 'demo_sent'
  when 'discovery_meeting' then 'call_scheduled'
  when 'scope_definition' then 'call_scheduled'
  when 'agreement' then 'proposal_sent'
  when 'onboarding' then 'partner'
end;

drop trigger creators_stage_history on crm.creators;
drop function crm.record_stage_change();
drop table crm.stage_changes;
alter table crm.creators drop column stage, drop column fit_score;
drop type crm.commercial_stage;

-- Every state change, for the funnel and the conversion times.
create table crm.state_changes (
  id bigint generated always as identity primary key,
  creator_id uuid not null references crm.creators (id) on delete cascade,
  from_state crm.pipeline_state,
  to_state crm.pipeline_state not null,
  changed_at timestamptz not null default now()
);
create index state_changes_creator on crm.state_changes (creator_id, changed_at);

-- security definer: the owner cannot write state_changes, only this trigger.
create function crm.record_state_change() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into crm.state_changes (creator_id, from_state, to_state)
    values (new.id, null, new.state);
  elsif new.state is distinct from old.state then
    insert into crm.state_changes (creator_id, from_state, to_state)
    values (new.id, old.state, new.state);
  end if;
  return new;
end;
$$;

create trigger creators_state_history
  after insert or update of state on crm.creators
  for each row execute function crm.record_state_change();

-- The status summarizes the state: partner is won; discarded is discarded,
-- or lost when the creator said no; any other state is open. Marking a
-- creator discarded or lost by status takes it off the board too.
create function crm.sync_status_with_state() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.status in ('discarded', 'lost') and new.status <> old.status
     and new.state = old.state then
    new.state := 'discarded';
  end if;
  if new.state = 'partner' then
    new.status := 'won';
    new.next_follow_up_at := null;
  elsif new.state = 'discarded' then
    if new.status <> 'lost' then
      new.status := 'discarded';
    end if;
    new.next_follow_up_at := null;
  elsif new.status <> 'open' then
    new.status := 'open';
    new.status_reason := null;
  end if;
  return new;
end;
$$;

create trigger creators_status_sync
  before insert or update of state, status on crm.creators
  for each row execute function crm.sync_status_with_state();

-- Position of a state in the board, to only ever move a creator forward.
create function crm.state_position(state crm.pipeline_state) returns integer
language sql immutable
set search_path = ''
as $$
  select array_position(enum_range(null::crm.pipeline_state), state)
$$;

-- Moves an open creator forward to `target`; never backwards, never out of
-- partner or discarded.
create function crm.advance_state(creator uuid, target crm.pipeline_state) returns void
language sql
set search_path = ''
as $$
  update crm.creators
  set state = target
  where id = creator
    and status = 'open'
    and state not in ('partner', 'discarded')
    and crm.state_position(state) < crm.state_position(target)
$$;

-- Follow-up cadence (docs/domain.md, "Touches and the follow-up cadence").
drop trigger contacts_discard_unanswered on crm.contacts;
drop function crm.discard_after_unanswered_contacts();

create function crm.apply_contact() returns trigger
language plpgsql
set search_path = ''
as $$
declare
  creator crm.creators%rowtype;
  last_reply timestamptz;
  sequence_start timestamptz;
  step integer;
  next_state crm.pipeline_state;
  next_follow_up timestamptz;
begin
  select * into creator from crm.creators where id = new.creator_id for update;

  if new.direction = 'inbound' then
    if creator.state in ('to_study', 'warming', 'ready_to_send', 'sent', 'follow_up_1',
                         'follow_up_2', 'discarded') then
      update crm.creators
      set state = 'replied', status = 'open', status_reason = null, next_follow_up_at = null
      where id = new.creator_id;
    end if;
    return new;
  end if;

  if creator.first_contact_at is null then
    update crm.creators set first_contact_at = new.occurred_at where id = new.creator_id;
  end if;

  if creator.state not in ('to_study', 'warming', 'ready_to_send', 'sent', 'follow_up_1',
                           'follow_up_2') or creator.status <> 'open' then
    return new;
  end if;

  -- The step of the sequence comes from the board, so an imported creator
  -- already on its second follow-up continues from there. The sequence
  -- starts at its first recorded message, or at the first contact date the
  -- board brought when no message is recorded.
  step := case creator.state
    when 'sent' then 2
    when 'follow_up_1' then 3
    when 'follow_up_2' then 4
    else 1
  end;
  select max(i.occurred_at) into last_reply
  from crm.contacts i where i.creator_id = new.creator_id and i.direction = 'inbound';
  select min(c.occurred_at) into sequence_start
  from crm.contacts c
  where c.creator_id = new.creator_id
    and c.direction = 'outbound'
    and c.occurred_at > coalesce(last_reply, '-infinity'::timestamptz);
  if last_reply is null then
    sequence_start := least(sequence_start, creator.first_contact_at, new.occurred_at);
  end if;

  if step >= 4 or new.occurred_at >= sequence_start + interval '14 days' then
    next_state := 'discarded';
    next_follow_up := null;
  elsif step = 3 then
    next_state := 'follow_up_2';
    next_follow_up := sequence_start + interval '14 days';
  elsif step = 2 then
    next_state := 'follow_up_1';
    next_follow_up := sequence_start + interval '7 days';
  else
    next_state := 'sent';
    next_follow_up := sequence_start + interval '3 days';
  end if;

  update crm.creators
  set state = next_state,
      next_follow_up_at = next_follow_up,
      status_reason = case when next_state = 'discarded' then 'no_reply' else status_reason end
  where id = new.creator_id;
  return new;
end;
$$;

create trigger contacts_apply
  after insert on crm.contacts
  for each row execute function crm.apply_contact();

-- Day 14 with no reply: discards every open creator still waiting. Returns
-- how many it discarded. The Today page runs it.
create function crm.discard_unanswered(at timestamptz default now()) returns integer
language plpgsql
set search_path = ''
as $$
declare
  discarded integer;
begin
  with waiting as (
    select cr.id
    from crm.creators cr
    where cr.status = 'open'
      and cr.state in ('sent', 'follow_up_1', 'follow_up_2')
      and coalesce(
        (select min(c.occurred_at)
         from crm.contacts c
         where c.creator_id = cr.id
           and c.direction = 'outbound'
           and c.occurred_at > coalesce(
             (select max(i.occurred_at) from crm.contacts i
              where i.creator_id = cr.id and i.direction = 'inbound'),
             '-infinity'::timestamptz)),
        cr.first_contact_at
      ) <= at - interval '14 days'
  )
  update crm.creators
  set state = 'discarded', status_reason = 'no_reply'
  where id in (select id from waiting);
  get diagnostics discarded = row_count;
  return discarded;
end;
$$;

grant execute on function crm.discard_unanswered(timestamptz) to authenticated;
grant execute on function crm.advance_state(uuid, crm.pipeline_state) to authenticated;
grant execute on function crm.state_position(crm.pipeline_state) to authenticated;

-- The Loom becomes the demo page: a published page, with an optional video.
alter table crm.looms rename to demos;
alter index crm.looms_creator rename to demos_creator;
alter table crm.demos
  add column video_url text check (video_url is null or video_url ~ '^https://'),
  add column replied_at timestamptz;

create function crm.apply_demo() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status in ('sent', 'viewed', 'replied') then
    perform crm.advance_state(new.creator_id, 'demo_sent');
  end if;
  return new;
end;
$$;

create trigger demos_apply
  after insert or update of status on crm.demos
  for each row execute function crm.apply_demo();

create function crm.apply_meeting() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'scheduled' then
    perform crm.advance_state(new.creator_id, 'call_scheduled');
  end if;
  return new;
end;
$$;

create trigger meetings_apply
  after insert on crm.meetings
  for each row execute function crm.apply_meeting();

create function crm.apply_proposal() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'accepted' then
    perform crm.advance_state(new.creator_id, 'partner');
  elsif new.status = 'sent' then
    perform crm.advance_state(new.creator_id, 'proposal_sent');
  end if;
  return new;
end;
$$;

create trigger proposals_apply
  after insert or update of status on crm.proposals
  for each row execute function crm.apply_proposal();

-- Owner-only access on the new table; the history is written only by its trigger.
alter table crm.state_changes enable row level security;
alter table crm.state_changes force row level security;
create policy owner_all on crm.state_changes for all to authenticated
  using (crm.is_owner()) with check (crm.is_owner());
grant select on crm.state_changes to authenticated;
