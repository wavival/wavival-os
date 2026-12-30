import { describe, expect, it, vi } from 'vitest';
import {
  closeRate,
  funnel,
  responseRate,
  responseRateByChannel,
  responseRateByVersion,
  revenueTotals,
  statusCounts,
  weekOf,
  weeklyActivity,
} from '@/lib/crm/metrics';
import type { Creator, DashboardData, TodayData } from '@/lib/crm/queries';
import {
  dailyCaps,
  followUpDays,
  nextFollowUpDay,
  sequenceDay,
  todayBoard,
} from '@/lib/crm/schedule';
import { colombiaToday, officialTrm, trmQuery } from '@/lib/crm/trm';
import { colombiaDay, formatPercent } from '@/lib/format';

vi.mock('server-only', () => ({}));

type Row = DashboardData['creators'][number];
const creator = (
  id: string,
  state: Row['state'],
  status: Row['status'] = 'open',
  extra: Partial<Row> = {},
): Row => ({
  id,
  state,
  status,
  created_at: '2026-12-01T15:00:00Z',
  message_version: null,
  first_contact_at: null,
  ...extra,
});
const change = (
  creator_id: string,
  to_state: Row['state'],
  changed_at = '2026-12-02T15:00:00Z',
) => ({
  creator_id,
  to_state,
  changed_at,
});

describe('metrics', () => {
  const creators = [
    creator('a', 'to_study'),
    creator('b', 'sent', 'open', {
      first_contact_at: '2026-12-02T15:00:00Z',
      message_version: 'A',
    }),
    creator('c', 'discarded', 'discarded', {
      first_contact_at: '2026-12-02T15:00:00Z',
      message_version: 'B',
    }),
    creator('d', 'demo_sent', 'open', {
      first_contact_at: '2026-12-02T15:00:00Z',
      message_version: 'A',
    }),
    creator('e', 'partner', 'won', {
      first_contact_at: '2026-12-02T15:00:00Z',
      message_version: 'B',
    }),
  ];
  const stateChanges = [
    change('a', 'to_study'),
    change('b', 'sent'),
    change('c', 'sent'),
    change('c', 'follow_up_1'),
    change('c', 'discarded'),
    change('d', 'sent'),
    change('d', 'replied'),
    change('d', 'demo_sent'),
    change('e', 'sent'),
    change('e', 'replied'),
    change('e', 'demo_sent'),
    change('e', 'call_scheduled'),
    change('e', 'proposal_sent'),
    change('e', 'partner'),
  ];

  it('counts each state now and everyone that ever reached it, discarded included', () => {
    const rows = funnel({ creators, stateChanges });
    expect(rows.map((r) => r.state)).not.toContain('discarded');
    expect(rows.find((r) => r.state === 'sent')).toEqual({ state: 'sent', current: 1, reached: 4 });
    expect(rows.find((r) => r.state === 'follow_up_1')).toEqual({
      state: 'follow_up_1',
      current: 0,
      reached: 3,
    });
    expect(rows.find((r) => r.state === 'partner')).toEqual({
      state: 'partner',
      current: 0,
      reached: 1,
    });
  });

  it('computes response and close rates over contacted creators', () => {
    expect(responseRate(creators, stateChanges)).toBe(2 / 4);
    expect(closeRate(creators)).toBe(1 / 4);
    expect(responseRate([creator('x', 'to_study')], [])).toBeNull();
    expect(closeRate([])).toBeNull();
  });

  it('compares the two message versions', () => {
    const byVersion = responseRateByVersion({ creators, stateChanges });
    expect(byVersion.A).toEqual({ contacted: 2, replied: 1, rate: 0.5 });
    expect(byVersion.B).toEqual({ contacted: 2, replied: 1, rate: 0.5 });
  });

  it('attributes each creator to the channel of its first message', () => {
    const rates = responseRateByChannel([
      {
        creator_id: 'b',
        channel: 'instagram_dm',
        direction: 'outbound',
        occurred_at: '2026-12-02T15:00:00Z',
      },
      {
        creator_id: 'b',
        channel: 'email',
        direction: 'outbound',
        occurred_at: '2026-12-05T15:00:00Z',
      },
      {
        creator_id: 'd',
        channel: 'email',
        direction: 'outbound',
        occurred_at: '2026-12-02T15:00:00Z',
      },
      {
        creator_id: 'd',
        channel: 'email',
        direction: 'inbound',
        occurred_at: '2026-12-03T15:00:00Z',
      },
    ]);
    expect(rates).toEqual({
      instagram_dm: { contacted: 1, replied: 0, rate: 0 },
      email: { contacted: 1, replied: 1, rate: 1 },
    });
  });

  it('counts statuses', () => {
    expect(statusCounts(creators)).toEqual({ open: 3, won: 1, lost: 0, discarded: 1 });
  });

  it('converts each amount with its own frozen trm', () => {
    const totals = revenueTotals(
      [
        { kind: 'our_share', amount: 100, currency: 'USD', trm: 4000, occurred_on: '2026-12-01' },
        {
          kind: 'our_share',
          amount: 410000,
          currency: 'COP',
          trm: 4100,
          occurred_on: '2026-12-02',
        },
        { kind: 'expense', amount: 5, currency: 'USD', trm: 4000, occurred_on: '2026-12-02' },
      ],
      'our_share',
    );
    expect(totals).toEqual({ cop: 810000, usd: 200 });
  });

  it('groups weeks from Monday in Colombia time', () => {
    expect(weekOf('2026-12-07T04:00:00Z')).toBe('2026-11-30');
    expect(weekOf('2026-12-07T06:00:00Z')).toBe('2026-12-07');
    const activity = weeklyActivity(
      {
        creators: [],
        stateChanges: [
          change('a', 'replied', '2026-12-01T15:00:00Z'),
          change('a', 'partner', '2026-12-08T15:00:00Z'),
        ],
        contacts: [
          {
            creator_id: 'a',
            channel: 'email',
            direction: 'outbound',
            occurred_at: '2026-12-01T15:00:00Z',
          },
          {
            creator_id: 'b',
            channel: 'email',
            direction: 'outbound',
            occurred_at: '2026-12-08T15:00:00Z',
          },
          {
            creator_id: 'a',
            channel: 'email',
            direction: 'inbound',
            occurred_at: '2026-12-08T16:00:00Z',
          },
        ],
        revenues: [],
        followUps: [],
      },
      2,
      new Date('2026-12-09T15:00:00Z'),
    );
    expect(activity).toEqual({
      weeks: ['2026-11-30', '2026-12-07'],
      sent: [1, 1],
      replies: [1, 0],
      demos: [0, 0],
      calls: [0, 0],
      partners: [0, 1],
    });
  });
});

describe('schedule', () => {
  const now = new Date('2026-12-09T15:00:00Z');

  it('puts overdue follow-ups first, then today, then later days', () => {
    const days = followUpDays(
      [
        { id: 'c', name: 'C', state: 'sent', next_follow_up_at: '2026-12-12T14:00:00Z' },
        { id: 'b', name: 'B', state: 'follow_up_1', next_follow_up_at: '2026-12-09T20:00:00Z' },
        { id: 'a', name: 'A', state: 'follow_up_2', next_follow_up_at: '2026-12-01T14:00:00Z' },
      ],
      now,
    );
    expect(days.map((d) => d.key)).toEqual(['overdue', 'today', '2026-12-12']);
    expect(days[0]!.label).toBe('Atrasados');
  });

  it('counts the day of the sequence and the follow-up the method asks for', () => {
    expect(sequenceDay('2026-12-02T15:00:00Z', now)).toBe(7);
    expect(sequenceDay(null, now)).toBeNull();
    expect([1, 2, 3, 4].map(nextFollowUpDay)).toEqual([3, 7, 14, null]);
  });

  it('measures the day against the 20 to 30 cap per channel', () => {
    const sent = (channel: string, n: number) =>
      Array.from({ length: n }, (_, i) => ({ channel, creator_id: `${channel}${i}` }));
    const caps = dailyCaps([
      ...sent('instagram_dm', 31),
      ...sent('email', 20),
      ...sent('whatsapp', 2),
    ]);
    expect(caps.map((c) => [c.channel, c.sent, c.level])).toEqual([
      ['instagram_dm', 31, 'over'],
      ['email', 20, 'ok'],
      ['whatsapp', 2, 'under'],
    ]);
    expect(caps[0]!.label).toBe('Mensaje de Instagram');
  });

  it('orders the day: replies, due follow-ups with their day, demos, calls, caps', () => {
    const base = {
      id: 'x',
      name: 'X',
      email: null,
      phone: null,
      country: null,
      status: 'open',
      status_reason: null,
      score: 80,
      signals: null,
      message_angle: null,
      message_version: 'A',
      audience_notes: null,
      source: null,
      next_step: null,
      notes: null,
      created_at: '2026-12-01T15:00:00Z',
      updated_at: '2026-12-01T15:00:00Z',
    } satisfies Partial<Creator>;
    const data: TodayData = {
      now: now.toISOString(),
      replied: [],
      due: [
        {
          ...base,
          id: 'late',
          state: 'follow_up_2',
          first_contact_at: '2026-11-24T15:00:00Z',
          next_follow_up_at: '2026-12-08T15:00:00Z',
        },
        {
          ...base,
          id: 'today',
          state: 'sent',
          first_contact_at: '2026-12-06T15:00:00Z',
          next_follow_up_at: '2026-12-09T15:00:00Z',
        },
      ],
      demosToBuild: [],
      meetings: [],
      sentToday: [{ channel: 'email', creator_id: 'a' }],
      readyToSend: [],
      queue: { to_study: 10, warming: 5, ready_to_send: 3 },
    };
    const board = todayBoard(data);
    expect(board.due.map((d) => [d.id, d.day, d.overdue, d.closing])).toEqual([
      ['late', 15, true, true],
      ['today', 3, false, false],
    ]);
    expect(board.caps).toEqual([
      { channel: 'email', label: 'Correo', sent: 1, min: 20, max: 30, level: 'under' },
    ]);
    expect(board.queueLow).toBe(true);
  });
});

describe('trm', () => {
  it('asks for the rate whose range holds the day', () => {
    const url = new URL(trmQuery('2026-12-06'));
    expect(url.searchParams.get('$where')).toBe(
      "vigenciadesde <= '2026-12-06T00:00:00.000' AND vigenciahasta >= '2026-12-06T00:00:00.000'",
    );
  });

  it('rounds the rate and fails when the source has none', async () => {
    const ok = vi.fn(async () => new Response(JSON.stringify([{ valor: '4012.345' }])));
    expect(await officialTrm('2026-12-06', ok as never)).toBe(4012.35);
    const empty = vi.fn(async () => new Response('[]'));
    await expect(officialTrm('2026-12-06', empty as never)).rejects.toThrow('No TRM');
    const down = vi.fn(async () => new Response('', { status: 503 }));
    await expect(officialTrm('2026-12-06', down as never)).rejects.toThrow('503');
    await expect(officialTrm("2026-12-06' OR 1=1", ok as never)).rejects.toThrow('Invalid day');
  });

  it('knows the day in Colombia', () => {
    expect(colombiaToday(new Date('2026-12-10T03:00:00Z'))).toBe('2026-12-09');
    expect(colombiaDay('2026-12-10T03:00:00Z')).toBe('2026-12-09');
    expect(formatPercent(null)).toBe('Sin datos');
  });
});
