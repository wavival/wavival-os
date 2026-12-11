import { COMMERCIAL_STAGES, type CommercialStage } from '@/lib/crm/domain';
import type { DashboardData } from '@/lib/crm/queries';

/** Pure figures of the commercial dashboard, computed from its raw rows. */

const STAGES = Object.keys(COMMERCIAL_STAGES) as CommercialStage[];
const stageIndex = (stage: CommercialStage) => STAGES.indexOf(stage);

export type Funnel = { stage: CommercialStage; current: number; reached: number }[];

/** Per stage: creators sitting in it now, and creators that ever reached it or a later one. */
export function funnel(creators: DashboardData['creators']): Funnel {
  return STAGES.map((stage, index) => ({
    stage,
    current: creators.filter((c) => c.stage === stage && c.status === 'open').length,
    reached: creators.filter((c) => stageIndex(c.stage) >= index).length,
  }));
}

/** Share (0 to 1) of contacted creators that reached an agreement; null with no contacts. */
export function closeRate(creators: DashboardData['creators']): number | null {
  const contacted = creators.filter((c) => stageIndex(c.stage) >= stageIndex('first_contact'));
  if (contacted.length === 0) return null;
  const won = contacted.filter(
    (c) => c.status === 'won' || stageIndex(c.stage) >= stageIndex('agreement'),
  );
  return won.length / contacted.length;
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

/** New prospects and reached agreements per week, for the last `weeks` weeks ending at `now`. */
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
  return {
    weeks: labels,
    prospects: count(data.creators.map((c) => c.created_at)),
    agreements: count(
      data.stageChanges.filter((s) => s.to_stage === 'agreement').map((s) => s.changed_at),
    ),
  };
}
