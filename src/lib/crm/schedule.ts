import {
  CONTACT_CHANNELS,
  DAILY_CONTACT_CAP,
  DISCARD_AFTER_DAYS,
  FOLLOW_UP_DAYS,
} from '@/lib/crm/domain';
import type { Creator, TodayData } from '@/lib/crm/queries';
import { colombiaDay, formatDate } from '@/lib/format';

type FollowUp = Pick<Creator, 'id' | 'name' | 'state' | 'next_follow_up_at'>;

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

/** Which follow-up a waiting creator is on, counted from the first message: day 3, 7 or 14. */
export function sequenceDay(firstContactAt: string | null, now = new Date()): number | null {
  if (!firstContactAt) return null;
  const elapsed = now.getTime() - new Date(firstContactAt).getTime();
  return Math.floor(elapsed / 86_400_000);
}

/** The follow-up the method asks for next, or null once the sequence is over. */
export function nextFollowUpDay(outboundCount: number): number | null {
  return FOLLOW_UP_DAYS[outboundCount - 1] ?? null;
}

export type DailyCap = {
  channel: string;
  label: string;
  sent: number;
  min: number;
  max: number;
  /** `under`, `ok` or `over` the 20 to 30 window. */
  level: 'under' | 'ok' | 'over';
};

/** Outbound contacts sent today per channel against the method's cap. */
export function dailyCaps(sentToday: TodayData['sentToday']): DailyCap[] {
  const counts = new Map<string, number>();
  for (const contact of sentToday) {
    counts.set(contact.channel, (counts.get(contact.channel) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([channel, sent]) => ({
      channel,
      label: CONTACT_CHANNELS[channel as keyof typeof CONTACT_CHANNELS] ?? channel,
      sent,
      min: DAILY_CONTACT_CAP.min,
      max: DAILY_CONTACT_CAP.max,
      level: (sent > DAILY_CONTACT_CAP.max
        ? 'over'
        : sent >= DAILY_CONTACT_CAP.min
          ? 'ok'
          : 'under') as DailyCap['level'],
    }))
    .sort((a, b) => b.sent - a.sent);
}

export type TodayBoard = {
  /** Replies with no answer yet: always first. */
  replied: TodayData['replied'];
  /** Follow-ups overdue and due today, with the day of the sequence each is on. */
  due: (Creator & { day: number | null; overdue: boolean; closing: boolean })[];
  demosToBuild: TodayData['demosToBuild'];
  meetings: TodayData['meetings'];
  caps: DailyCap[];
  readyToSend: TodayData['readyToSend'];
  queue: TodayData['queue'];
  /** True when fewer than 30 creators wait in the queue: time to find more. */
  queueLow: boolean;
};

/** The day's work in the order the method prescribes. */
export function todayBoard(data: TodayData): TodayBoard {
  const now = new Date(data.now);
  const today = colombiaDay(data.now);
  return {
    replied: data.replied,
    due: data.due.map((creator) => {
      const day = sequenceDay(creator.first_contact_at, now);
      return {
        ...creator,
        day,
        overdue: creator.next_follow_up_at ? colombiaDay(creator.next_follow_up_at) < today : false,
        closing: day !== null && day >= DISCARD_AFTER_DAYS,
      };
    }),
    demosToBuild: data.demosToBuild,
    meetings: data.meetings,
    caps: dailyCaps(data.sentToday),
    readyToSend: data.readyToSend,
    queue: data.queue,
    queueLow: data.queue.to_study + data.queue.warming + data.queue.ready_to_send < 30,
  };
}
