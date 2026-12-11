import 'server-only';
import { notFound } from 'next/navigation';
import type { CommercialStage, CreatorStatus, ProjectPhase } from '@/lib/crm/domain';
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
  stage: CommercialStage;
  status: CreatorStatus;
  status_reason: string | null;
  fit_score: number | null;
  audience_notes: string | null;
  source: string | null;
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
  channel: string;
  direction: 'outbound' | 'inbound';
  occurred_at: string;
  summary: string;
};
export type Loom = {
  id: string;
  url: string;
  status: string;
  sent_at: string | null;
  notes: string | null;
  created_at: string;
};
export type Meeting = {
  id: string;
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
  stage?: CommercialStage;
  status?: CreatorStatus;
};

export async function listCreators(filters: CreatorFilters = {}): Promise<CreatorRow[]> {
  let query = (await crm()).from('creators').select(CREATOR_LIST).order('updated_at', {
    ascending: false,
  });
  if (filters.stage) query = query.eq('stage', filters.stage);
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
  const [contacts, looms, meetings, proposals, collaborations] = await Promise.all([
    db.from('contacts').select('*').eq('creator_id', id).order('occurred_at', { ascending: false }),
    db.from('looms').select('*').eq('creator_id', id).order('created_at', { ascending: false }),
    db
      .from('meetings')
      .select('*')
      .eq('creator_id', id)
      .order('scheduled_at', { ascending: false }),
    db.from('proposals').select('*').eq('creator_id', id).order('created_at', { ascending: false }),
    db.from('collaborations').select('*').eq('creator_id', id),
  ]);
  return {
    creator,
    contacts: rows<Contact[]>(contacts),
    looms: rows<Loom[]>(looms),
    meetings: rows<Meeting[]>(meetings),
    proposals: rows<Proposal[]>(proposals),
    collaborations: rows<Collaboration[]>(collaborations),
  };
}

export async function listNiches(): Promise<string[]> {
  const data = rows<{ name: string }[]>(
    await (await crm()).from('niches').select('name').order('name'),
  );
  return data.map((niche) => niche.name);
}

/** Open prospects with a follow-up date, soonest first. */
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

export type DashboardData = {
  creators: Pick<Creator, 'stage' | 'status' | 'created_at'>[];
  stageChanges: { to_stage: CommercialStage; changed_at: string }[];
  revenues: Pick<Revenue, 'kind' | 'amount' | 'currency' | 'trm' | 'occurred_on'>[];
  followUps: Pick<Creator, 'id' | 'name' | 'stage' | 'next_follow_up_at'>[];
};

export async function dashboardData(): Promise<DashboardData> {
  const db = await crm();
  const [creators, stageChanges, revenues, followUps] = await Promise.all([
    db.from('creators').select('stage, status, created_at').limit(10_000),
    db.from('stage_changes').select('to_stage, changed_at').limit(50_000),
    db.from('revenues').select('kind, amount, currency, trm, occurred_on').limit(50_000),
    db
      .from('creators')
      .select('id, name, stage, next_follow_up_at')
      .eq('status', 'open')
      .not('next_follow_up_at', 'is', null)
      .order('next_follow_up_at')
      .limit(8),
  ]);
  return {
    creators: rows(creators),
    stageChanges: rows(stageChanges),
    revenues: rows(revenues),
    followUps: rows(followUps),
  };
}
