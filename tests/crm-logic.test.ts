import { describe, expect, it, vi } from 'vitest';
import {
  closeRate,
  funnel,
  revenueTotals,
  statusCounts,
  weekOf,
  weeklyActivity,
} from '@/lib/crm/metrics';
import { followUpDays } from '@/lib/crm/schedule';
import { colombiaToday, officialTrm, trmQuery } from '@/lib/crm/trm';
import { colombiaDay, formatPercent } from '@/lib/format';

vi.mock('server-only', () => ({}));

const creator = (stage: string, status = 'open', created_at = '2026-12-01T15:00:00Z') =>
  ({ stage, status, created_at }) as never;

describe('metrics', () => {
  const creators = [
    creator('prospecting'),
    creator('first_contact'),
    creator('follow_up', 'discarded'),
    creator('agreement', 'open'),
    creator('onboarding', 'won'),
  ];

  it('counts each stage now and everyone that reached it', () => {
    const rows = funnel(creators);
    expect(rows[0]).toEqual({ stage: 'prospecting', current: 1, reached: 5 });
    expect(rows.find((r) => r.stage === 'agreement')).toEqual({
      stage: 'agreement',
      current: 1,
      reached: 2,
    });
  });

  it('computes the close rate over contacted creators', () => {
    expect(closeRate(creators)).toBe(2 / 4);
    expect(closeRate([creator('prospecting')])).toBeNull();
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
        creators: [creator('prospecting', 'open', '2026-12-08T15:00:00Z')],
        stageChanges: [{ to_stage: 'agreement', changed_at: '2026-12-01T15:00:00Z' }],
        revenues: [],
        followUps: [],
      },
      2,
      new Date('2026-12-09T15:00:00Z'),
    );
    expect(activity).toEqual({
      weeks: ['2026-11-30', '2026-12-07'],
      prospects: [0, 1],
      agreements: [1, 0],
    });
  });
});

describe('followUpDays', () => {
  it('puts overdue first, then today, then later days', () => {
    const now = new Date('2026-12-09T15:00:00Z');
    const days = followUpDays(
      [
        { id: 'c', name: 'C', stage: 'follow_up', next_follow_up_at: '2026-12-12T14:00:00Z' },
        { id: 'b', name: 'B', stage: 'follow_up', next_follow_up_at: '2026-12-09T20:00:00Z' },
        { id: 'a', name: 'A', stage: 'follow_up', next_follow_up_at: '2026-12-01T14:00:00Z' },
      ],
      now,
    );
    expect(days.map((d) => d.key)).toEqual(['overdue', 'today', '2026-12-12']);
    expect(days[0]!.label).toBe('Atrasados');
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
