import { describe, expect, it } from 'vitest';
import {
  channelSchema,
  contactSchema,
  creatorSchema,
  fieldErrors,
  formObject,
  meetingSchema,
  nichesSchema,
  proposalSchema,
  revenueSchema,
} from '@/lib/crm/forms';

const ID = '3f2b6c4e-1d0a-4b8e-9c7f-2a5d6e8f0b1c';

describe('creatorSchema', () => {
  it('turns empty strings into null and reads the follow-up in Colombia time', () => {
    const creator = creatorSchema.parse({
      name: '  Ana  ',
      email: '',
      country: 'co',
      fit_score: '4',
      next_follow_up_at: '2026-12-10',
    });
    expect(creator).toMatchObject({
      name: 'Ana',
      email: null,
      country: 'CO',
      fit_score: 4,
      phone: null,
    });
    expect(creator.next_follow_up_at).toBe('2026-12-10T14:00:00.000Z');
  });

  it('rejects a missing name, a bad email and a score out of range', () => {
    const result = creatorSchema.safeParse({ name: '', email: 'no', fit_score: '9' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(Object.keys(fieldErrors(result.error)).sort()).toEqual(['email', 'fit_score', 'name']);
    }
  });
});

describe('channelSchema', () => {
  it('reads a checkbox and accepts only http links', () => {
    const base = { creator_id: ID, platform: 'instagram', handle: '@ana' };
    expect(channelSchema.parse({ ...base, is_primary: 'on' }).is_primary).toBe(true);
    expect(channelSchema.parse(base).is_primary).toBe(false);
    expect(channelSchema.safeParse({ ...base, url: 'javascript:alert(1)' }).success).toBe(false);
  });
});

describe('nichesSchema', () => {
  it('drops duplicates and allows at most three subniches', () => {
    expect(nichesSchema.parse({ creator_id: ID, niches: ['fit', 'fit', 'yoga'] }).niches).toEqual([
      'fit',
      'yoga',
    ]);
    expect(nichesSchema.safeParse({ creator_id: ID, niches: ['a', 'b', 'c', 'd'] }).success).toBe(
      false,
    );
  });
});

describe('contactSchema', () => {
  it('defaults the moment to now', () => {
    const before = Date.now();
    const contact = contactSchema.parse({
      creator_id: ID,
      channel: 'instagram_dm',
      direction: 'outbound',
      summary: 'Hola',
    });
    expect(Date.parse(contact.occurred_at)).toBeGreaterThanOrEqual(before);
  });
});

describe('meetingSchema', () => {
  it('joins the day and the Colombia time', () => {
    const meeting = meetingSchema.parse({
      creator_id: ID,
      kind: 'discovery',
      status: 'scheduled',
      scheduled_on: '2026-12-11',
      scheduled_time: '15:30',
    });
    expect(meeting.scheduled_at).toBe('2026-12-11T20:30:00.000Z');
    expect(meeting).not.toHaveProperty('scheduled_on');
  });
});

describe('proposalSchema', () => {
  const base = { creator_id: ID, status: 'draft' };

  it('needs a share for revenue share and a fee with its currency for a fixed fee', () => {
    expect(proposalSchema.safeParse({ ...base, model: 'revenue_share' }).success).toBe(false);
    expect(
      proposalSchema.safeParse({ ...base, model: 'revenue_share', revenue_share_percent: '30' })
        .success,
    ).toBe(true);
    const fee = proposalSchema.safeParse({ ...base, model: 'fixed_fee', fixed_fee: '500' });
    expect(fee.success).toBe(false);
    if (!fee.success)
      expect(fieldErrors(fee.error).fixed_fee).toBe('Escribe la tarifa y su moneda.');
    expect(
      proposalSchema.safeParse({
        ...base,
        model: 'hybrid',
        revenue_share_percent: '20',
        fixed_fee: '500',
        currency: 'USD',
      }).success,
    ).toBe(true);
  });
});

describe('revenueSchema', () => {
  it('requires the day, the amount and the currency', () => {
    expect(
      revenueSchema.safeParse({
        collaboration_id: ID,
        kind: 'gross_sales',
        amount: '10',
        currency: 'USD',
      }).success,
    ).toBe(false);
    expect(
      revenueSchema.parse({
        collaboration_id: ID,
        kind: 'gross_sales',
        occurred_on: '2026-12-01',
        amount: '10.5',
        currency: 'COP',
        launch_id: '',
      }),
    ).toMatchObject({ amount: 10.5, launch_id: null });
  });
});

describe('formObject', () => {
  it('keeps repeated names as an array', () => {
    const form = new FormData();
    form.append('niches', 'a');
    form.append('niches', 'b');
    form.set('name', 'Ana');
    expect(formObject(form)).toEqual({ niches: ['a', 'b'], name: 'Ana' });
  });
});
