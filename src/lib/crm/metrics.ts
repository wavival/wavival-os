import { PIPELINE_STATES, type PipelineState } from '@/lib/crm/domain';
import type { DashboardData } from '@/lib/crm/queries';

/** Pure figures of the weekly review, computed from the dashboard's raw rows. */

const STATES = Object.keys(PIPELINE_STATES) as PipelineState[];
const stateIndex = (state: PipelineState) => STATES.indexOf(state);
/** States a creator passes through on the way to partner; discarded is a side exit. */
const PATH = STATES.filter((state) => state !== 'discarded');

export type Funnel = { state: PipelineState; current: number; reached: number }[];

/**
 * Per state of the path: creators sitting in it now, and creators that ever
 * reached it. "Reached" reads the state history, so a discarded creator still
 * counts in every state it passed.
 */
export function funnel(data: Pick<DashboardData, 'creators' | 'stateChanges'>): Funnel {
  const reachedBy = new Map<string, number>();
  for (const change of data.stateChanges) {
    const index = stateIndex(change.to_state);
    if (change.to_state === 'discarded') continue;
    reachedBy.set(change.creator_id, Math.max(reachedBy.get(change.creator_id) ?? -1, index));
  }
  return PATH.map((state) => {
    const index = stateIndex(state);
    return {
      state,
      current: data.creators.filter((c) => c.state === state && c.status === 'open').length,
      reached: [...reachedBy.values()].filter((reached) => reached >= index).length,
    };
  });
}

/** Share (0 to 1) of contacted creators that replied; null with no contacts. */
export function responseRate(
  creators: DashboardData['creators'],
  stateChanges: DashboardData['stateChanges'],
) {
  const contacted = creators.filter((c) => c.first_contact_at !== null);
  if (contacted.length === 0) return null;
  const replied = new Set(
    stateChanges.filter((s) => s.to_state === 'replied').map((s) => s.creator_id),
  );
  return contacted.filter((c) => replied.has(c.id)).length / contacted.length;
}

/** Response rate per first-message version (A or B), to pick the winning angle. */
export function responseRateByVersion(data: Pick<DashboardData, 'creators' | 'stateChanges'>) {
  const out: Record<'A' | 'B', { contacted: number; replied: number; rate: number | null }> = {
    A: { contacted: 0, replied: 0, rate: null },
    B: { contacted: 0, replied: 0, rate: null },
  };
  const replied = new Set(
    data.stateChanges.filter((s) => s.to_state === 'replied').map((s) => s.creator_id),
  );
  for (const creator of data.creators) {
    if (!creator.message_version || creator.first_contact_at === null) continue;
    const bucket = out[creator.message_version];
    bucket.contacted += 1;
    if (replied.has(creator.id)) bucket.replied += 1;
  }
  for (const bucket of Object.values(out)) {
    bucket.rate = bucket.contacted === 0 ? null : bucket.replied / bucket.contacted;
  }
  return out;
}

/** Per channel: creators first contacted there and how many of them ever replied. */
export function responseRateByChannel(contacts: DashboardData['contacts']) {
  const firstChannel = new Map<string, string>();
  const replied = new Set<string>();
  const sorted = [...contacts].sort((a, b) => a.occurred_at.localeCompare(b.occurred_at));
  for (const contact of sorted) {
    if (contact.direction === 'outbound') {
      if (!firstChannel.has(contact.creator_id))
        firstChannel.set(contact.creator_id, contact.channel);
    } else {
      replied.add(contact.creator_id);
    }
  }
  const out: Record<string, { contacted: number; replied: number; rate: number | null }> = {};
  for (const [creator, channel] of firstChannel) {
    out[channel] ??= { contacted: 0, replied: 0, rate: null };
    out[channel].contacted += 1;
    if (replied.has(creator)) out[channel].replied += 1;
  }
  for (const bucket of Object.values(out)) bucket.rate = bucket.replied / bucket.contacted;
  return out;
}

/** Share (0 to 1) of contacted creators that became partners; null with no contacts. */
export function closeRate(creators: DashboardData['creators']): number | null {
  const contacted = creators.filter((c) => c.first_contact_at !== null);
  if (contacted.length === 0) return null;
  return contacted.filter((c) => c.status === 'won').length / contacted.length;
}

export function statusCounts(creators: DashboardData['creators']) {
  const counts = { open: 0, won: 0, lost: 0, discarded: 0 };
  for (const creator of creators) counts[creator.status] += 1;
  return counts;
}

/** Revenue of one kind in COP and in USD, each row converted with its own frozen TRM. */
export function revenueTotals(revenues: DashboardData['revenues'], kind: string) {
  let cop = 0;
  let usd = 0;
  for (const r of revenues) {
    if (r.kind !== kind) continue;
    const amount = Number(r.amount);
    const trm = Number(r.trm);
    if (r.currency === 'COP') {
      cop += amount;
      usd += amount / trm;
    } else {
      usd += amount;
      cop += amount * trm;
    }
  }
  return { cop: Math.round(cop), usd: Math.round(usd * 100) / 100 };
}

/** Monday (UTC-5) of the week holding `iso`, YYYY-MM-DD. */
export function weekOf(iso: string): string {
  const local = new Date(new Date(iso).getTime() - 5 * 3_600_000);
  const day = (local.getUTCDay() + 6) % 7;
  local.setUTCDate(local.getUTCDate() - day);
  return local.toISOString().slice(0, 10);
}

/**
 * The weekly review: messages sent, replies, demos, calls and partners per
 * week, for the last `weeks` weeks ending at `now`.
 */
export function weeklyActivity(data: DashboardData, weeks = 8, now = new Date()) {
  const labels: string[] = [];
  const last = weekOf(now.toISOString());
  for (let i = weeks - 1; i >= 0; i--) {
    const day = new Date(`${last}T00:00:00Z`);
    day.setUTCDate(day.getUTCDate() - i * 7);
    labels.push(day.toISOString().slice(0, 10));
  }
  const count = (dates: string[]) =>
    labels.map((label) => dates.filter((date) => weekOf(date) === label).length);
  const reached = (state: PipelineState) =>
    count(data.stateChanges.filter((s) => s.to_state === state).map((s) => s.changed_at));
  return {
    weeks: labels,
    sent: count(data.contacts.filter((c) => c.direction === 'outbound').map((c) => c.occurred_at)),
    replies: reached('replied'),
    demos: reached('demo_sent'),
    calls: reached('call_scheduled'),
    partners: reached('partner'),
  };
}
