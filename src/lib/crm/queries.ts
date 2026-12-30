import 'server-only';
import { notFound } from 'next/navigation';
import type {
  CreatorStatus,
  Face,
  MachineStatus,
  PipelineState,
  ProjectPhase,
  StepStatus,
} from '@/lib/crm/domain';
import { PRE_CONTACT_STATES, WAITING_STATES } from '@/lib/crm/domain';
import { createClient } from '@/lib/supabase/server';

/**
 * Reads of the CRM, run as the signed-in owner: row level security returns
 * nothing to anyone else. Every read throws on a database error so the
 * page's error boundary shows it instead of an empty screen.
 */

export type Creator = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  country: string | null;
  state: PipelineState;
  status: CreatorStatus;
  status_reason: string | null;
  score: number | null;
  signals: string | null;
  message_angle: string | null;
  message_version: 'A' | 'B' | null;
  audience_notes: string | null;
  source: string | null;
  first_contact_at: string | null;
  next_step: string | null;
  next_follow_up_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type Channel = {
  id: string;
  creator_id: string;
  platform: string;
  handle: string;
  url: string | null;
  followers: number | null;
  is_primary: boolean;
};

export type CreatorRow = Creator & {
  creator_channels: Channel[];
  creator_niches: { niches: { name: string } | null }[];
};

export type Contact = {
  id: string;
  creator_id: string;
  channel: string;
  direction: 'outbound' | 'inbound';
  occurred_at: string;
  summary: string;
};
export type Demo = {
  id: string;
  creator_id: string;
  url: string;
  video_url: string | null;
  status: string;
  sent_at: string | null;
  viewed_at: string | null;
  replied_at: string | null;
  notes: string | null;
  created_at: string;
};
export type Meeting = {
  id: string;
  creator_id: string;
  kind: string;
  status: string;
  scheduled_at: string;
  duration_minutes: number | null;
  notes: string | null;
  outcome: string | null;
};
export type Proposal = {
  id: string;
  model: string;
  revenue_share_percent: number | null;
  fixed_fee: number | null;
  currency: 'USD' | 'COP' | null;
  trm: number | null;
  status: string;
  sent_at: string | null;
  decided_at: string | null;
  notes: string | null;
  created_at: string;
};
export type Collaboration = {
  id: string;
  creator_id: string;
  proposal_id: string | null;
  status: string;
  phase: ProjectPhase;
  started_on: string;
  ended_on: string | null;
  notes: string | null;
};
export type Launch = {
  id: string;
  collaboration_id: string;
  name: string;
  phase: ProjectPhase;
  status: string;
  starts_on: string | null;
  ends_on: string | null;
  notes: string | null;
};
export type Revenue = {
  id: string;
  collaboration_id: string;
  launch_id: string | null;
  kind: string;
  occurred_on: string;
  amount: number;
  currency: 'USD' | 'COP';
  trm: number;
  notes: string | null;
};
export type Machine = {
  id: string;
  name: string;
  face: Face;
  creator_id: string | null;
  collaboration_id: string | null;
  status: MachineStatus;
  niche: string | null;
  product: string | null;
  activation_on: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};
export type ProcessStep = {
  id: string;
  module: number;
  module_title: string;
  position: number;
  key: string;
  title: string;
  description: string | null;
  deliverable: string | null;
  faces: Face[];
  source: string | null;
};
export type MachineStep = {
  id: string;
  machine_id: string;
  step_id: string;
  status: StepStatus;
  deliverable_url: string | null;
  notes: string | null;
  done_at: string | null;
  updated_at: string;
  process_steps: ProcessStep | null;
};

async function crm() {
  return (await createClient()).schema('crm');
}

function rows<T>(result: { data: unknown; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}

const CREATOR_LIST = '*, creator_channels(*), creator_niches(niches(name))';

export type CreatorFilters = {
  search?: string;
  state?: PipelineState;
  status?: CreatorStatus;
};

export async function listCreators(filters: CreatorFilters = {}): Promise<CreatorRow[]> {
  let query = (await crm()).from('creators').select(CREATOR_LIST).order('updated_at', {
    ascending: false,
  });
  if (filters.state) query = query.eq('state', filters.state);
  if (filters.status) query = query.eq('status', filters.status);
  if (filters.search) {
    const term = filters.search.replace(/[%,()]/g, ' ').trim();
    if (term) query = query.or(`name.ilike.%${term}%,email.ilike.%${term}%`);
  }
  return rows<CreatorRow[]>(await query.limit(1000));
}

export async function getCreator(id: string) {
  const db = await crm();
  const creator = rows<CreatorRow | null>(
    await db.from('creators').select(CREATOR_LIST).eq('id', id).maybeSingle(),
  );
  if (!creator) notFound();
  const [contacts, demos, meetings, proposals, collaborations, machines] = await Promise.all([
    db.from('contacts').select('*').eq('creator_id', id).order('occurred_at', { ascending: false }),
    db.from('demos').select('*').eq('creator_id', id).order('created_at', { ascending: false }),
    db
      .from('meetings')
      .select('*')
      .eq('creator_id', id)
      .order('scheduled_at', { ascending: false }),
    db.from('proposals').select('*').eq('creator_id', id).order('created_at', { ascending: false }),
    db.from('collaborations').select('*').eq('creator_id', id),
    db.from('machines').select('*').eq('creator_id', id),
  ]);
  return {
    creator,
    contacts: rows<Contact[]>(contacts),
    demos: rows<Demo[]>(demos),
    meetings: rows<Meeting[]>(meetings),
    proposals: rows<Proposal[]>(proposals),
    collaborations: rows<Collaboration[]>(collaborations),
    machines: rows<Machine[]>(machines),
  };
}

export async function listNiches(): Promise<string[]> {
  const data = rows<{ name: string }[]>(
    await (await crm()).from('niches').select('name').order('name'),
  );
  return data.map((niche) => niche.name);
}

/** Open creators with a follow-up date, soonest first. */
export async function listFollowUps(): Promise<Creator[]> {
  return rows<Creator[]>(
    await (
      await crm()
    )
      .from('creators')
      .select('*')
      .eq('status', 'open')
      .not('next_follow_up_at', 'is', null)
      .order('next_follow_up_at')
      .limit(500),
  );
}

/** Raw rows of the Today page; `todayBoard` in schedule.ts turns them into its lists. */
export type TodayData = {
  now: string;
  /** Open creators that replied: their last contact is inbound. */
  replied: (Creator & { last_contact: Contact | null })[];
  /** Open creators whose follow-up is due today or overdue. */
  due: Creator[];
  /** Creators with a reply and no demo yet. */
  demosToBuild: Creator[];
  /** Meetings scheduled today. */
  meetings: (Meeting & { creators: { name: string } | null })[];
  /** Outbound contacts sent today, for the daily cap per channel. */
  sentToday: Pick<Contact, 'channel' | 'creator_id'>[];
  /** Creators ready to send, the day's batch. */
  readyToSend: Creator[];
  queue: { to_study: number; warming: number; ready_to_send: number };
};

export async function todayData(now = new Date()): Promise<TodayData> {
  const db = await crm();
  const colombiaStart = startOfColombiaDay(now);
  const colombiaEnd = new Date(colombiaStart.getTime() + 24 * 3_600_000);
  const [replied, due, demos, meetings, sentToday, ready, queue] = await Promise.all([
    db
      .from('creators')
      .select('*, contacts(*)')
      .eq('status', 'open')
      .in('state', ['replied', 'demo_sent', 'call_scheduled', 'proposal_sent'])
      .order('updated_at', { ascending: false })
      .limit(200),
    db
      .from('creators')
      .select('*')
      .eq('status', 'open')
      .lte('next_follow_up_at', colombiaEnd.toISOString())
      .order('next_follow_up_at')
      .limit(200),
    db.from('creators').select('*, demos(id)').eq('status', 'open').eq('state', 'replied'),
    db
      .from('meetings')
      .select('*, creators(name)')
      .eq('status', 'scheduled')
      .gte('scheduled_at', colombiaStart.toISOString())
      .lt('scheduled_at', colombiaEnd.toISOString())
      .order('scheduled_at'),
    db
      .from('contacts')
      .select('channel, creator_id')
      .eq('direction', 'outbound')
      .gte('occurred_at', colombiaStart.toISOString())
      .lt('occurred_at', colombiaEnd.toISOString()),
    db.from('creators').select('*').eq('status', 'open').eq('state', 'ready_to_send').limit(100),
    db
      .from('creators')
      .select('state')
      .eq('status', 'open')
      .in('state', [...PRE_CONTACT_STATES]),
  ]);
  const withContacts = rows<(Creator & { contacts: Contact[] })[]>(replied);
  const queueRows = rows<{ state: PipelineState }[]>(queue);
  return {
    now: now.toISOString(),
    replied: withContacts
      .map(({ contacts, ...creator }) => ({
        ...creator,
        last_contact:
          [...contacts].sort((a, b) => b.occurred_at.localeCompare(a.occurred_at))[0] ?? null,
      }))
      .filter((c) => c.last_contact?.direction === 'inbound'),
    due: rows<Creator[]>(due),
    demosToBuild: rows<(Creator & { demos: { id: string }[] })[]>(demos)
      .filter((c) => c.demos.length === 0)
      .map((c) => {
        const creator: Creator & { demos?: unknown } = { ...c };
        delete creator.demos;
        return creator as Creator;
      }),
    meetings: rows(meetings),
    sentToday: rows(sentToday),
    readyToSend: rows(ready),
    queue: {
      to_study: queueRows.filter((r) => r.state === 'to_study').length,
      warming: queueRows.filter((r) => r.state === 'warming').length,
      ready_to_send: queueRows.filter((r) => r.state === 'ready_to_send').length,
    },
  };
}

/** Midnight in Colombia (UTC-5) of the day holding `now`. */
export function startOfColombiaDay(now: Date): Date {
  const local = new Date(now.getTime() - 5 * 3_600_000);
  return new Date(
    Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate(), 5, 0, 0),
  );
}

export type CollaborationRow = Collaboration & {
  creators: { name: string } | null;
  launches: Launch[];
  revenues: Revenue[];
};

export async function listCollaborations(): Promise<CollaborationRow[]> {
  return rows<CollaborationRow[]>(
    await (
      await crm()
    )
      .from('collaborations')
      .select('*, creators(name), launches(*), revenues(*)')
      .order('started_on', { ascending: false }),
  );
}

export async function getCollaboration(id: string): Promise<CollaborationRow> {
  const collaboration = rows<CollaborationRow | null>(
    await (
      await crm()
    )
      .from('collaborations')
      .select('*, creators(name), launches(*), revenues(*)')
      .eq('id', id)
      .maybeSingle(),
  );
  if (!collaboration) notFound();
  return collaboration;
}

export type MachineRow = Machine & {
  creators: { name: string } | null;
  machine_steps: Pick<MachineStep, 'status'>[];
};

export async function listMachines(): Promise<MachineRow[]> {
  return rows<MachineRow[]>(
    await (
      await crm()
    )
      .from('machines')
      .select('*, creators(name), machine_steps(status)')
      .order('created_at', { ascending: false }),
  );
}

export async function getMachine(id: string) {
  const db = await crm();
  const machine = rows<(Machine & { creators: { name: string } | null }) | null>(
    await db.from('machines').select('*, creators(name)').eq('id', id).maybeSingle(),
  );
  if (!machine) notFound();
  const steps = rows<MachineStep[]>(
    await db.from('machine_steps').select('*, process_steps(*)').eq('machine_id', id),
  );
  steps.sort((a, b) => {
    const sa = a.process_steps;
    const sb = b.process_steps;
    if (!sa || !sb) return 0;
    return sa.module - sb.module || sa.position - sb.position;
  });
  return { machine, steps };
}

/** Open creators that can be the face of a new machine: partners without one. */
export async function listPartnersWithoutMachine(): Promise<Pick<Creator, 'id' | 'name'>[]> {
  const db = await crm();
  const [partners, machines] = await Promise.all([
    db.from('creators').select('id, name').eq('state', 'partner').order('name'),
    db.from('machines').select('creator_id').not('creator_id', 'is', null),
  ]);
  const taken = new Set(rows<{ creator_id: string }[]>(machines).map((m) => m.creator_id));
  return rows<Pick<Creator, 'id' | 'name'>[]>(partners).filter((p) => !taken.has(p.id));
}

export type DashboardData = {
  creators: Pick<
    Creator,
    'id' | 'state' | 'status' | 'created_at' | 'message_version' | 'first_contact_at'
  >[];
  stateChanges: { creator_id: string; to_state: PipelineState; changed_at: string }[];
  contacts: Pick<Contact, 'creator_id' | 'channel' | 'direction' | 'occurred_at'>[];
  revenues: Pick<Revenue, 'kind' | 'amount' | 'currency' | 'trm' | 'occurred_on'>[];
  followUps: Pick<Creator, 'id' | 'name' | 'state' | 'next_follow_up_at'>[];
};

export async function dashboardData(): Promise<DashboardData> {
  const db = await crm();
  const [creators, stateChanges, contacts, revenues, followUps] = await Promise.all([
    db
      .from('creators')
      .select('id, state, status, created_at, message_version, first_contact_at')
      .limit(10_000),
    db.from('state_changes').select('creator_id, to_state, changed_at').limit(50_000),
    db.from('contacts').select('creator_id, channel, direction, occurred_at').limit(100_000),
    db.from('revenues').select('kind, amount, currency, trm, occurred_on').limit(50_000),
    db
      .from('creators')
      .select('id, name, state, next_follow_up_at')
      .eq('status', 'open')
      .in('state', [...WAITING_STATES])
      .not('next_follow_up_at', 'is', null)
      .order('next_follow_up_at')
      .limit(8),
  ]);
  return {
    creators: rows(creators),
    stateChanges: rows(stateChanges),
    contacts: rows(contacts),
    revenues: rows(revenues),
    followUps: rows(followUps),
  };
}
