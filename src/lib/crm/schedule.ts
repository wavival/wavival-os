import type { Creator } from '@/lib/crm/queries';
import { colombiaDay, formatDate } from '@/lib/format';

type FollowUp = Pick<Creator, 'id' | 'name' | 'stage' | 'next_follow_up_at'>;

export type FollowUpDay = {
  /** `overdue`, `today` or the day, YYYY-MM-DD. */
  key: string;
  label: string;
  date: string | null;
  creators: FollowUp[];
};

/** Groups follow-ups by Colombia day: overdue ones first, then today, then each later day. */
export function followUpDays(followUps: FollowUp[], now = new Date()): FollowUpDay[] {
  const today = colombiaDay(now.toISOString());
  const days = new Map<string, FollowUpDay>();
  for (const creator of followUps) {
    if (!creator.next_follow_up_at) continue;
    const day = colombiaDay(creator.next_follow_up_at);
    const key = day < today ? 'overdue' : day === today ? 'today' : day;
    if (!days.has(key)) {
      days.set(key, {
        key,
        label: key === 'overdue' ? 'Atrasados' : key === 'today' ? 'Hoy' : formatDate(day),
        date: key === 'overdue' ? null : day,
        creators: [],
      });
    }
    days.get(key)!.creators.push(creator);
  }
  const order = (key: string) => (key === 'overdue' ? '0' : key === 'today' ? '1' : `2${key}`);
  return [...days.values()].sort((a, b) => order(a.key).localeCompare(order(b.key)));
}
