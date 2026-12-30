import { z } from 'zod';
import {
  COLLABORATION_MODELS,
  COLLABORATION_STATUSES,
  CONTACT_CHANNELS,
  CONTACT_DIRECTIONS,
  CREATOR_STATUSES,
  CURRENCIES,
  DEMO_STATUSES,
  FACES,
  LAUNCH_STATUSES,
  MACHINE_STATUSES,
  MAX_SCORE,
  MEETING_KINDS,
  MEETING_STATUSES,
  MESSAGE_VERSIONS,
  PIPELINE_STATES,
  PLATFORMS,
  PROJECT_PHASES,
  PROPOSAL_STATUSES,
  REVENUE_KINDS,
  STEP_STATUSES,
} from '@/lib/crm/domain';

/**
 * Validation of every CRM form, shared by the server actions and the tests.
 * Form values arrive as strings: an empty string means "not set".
 */

const keys = <T extends Record<string, string>>(labels: T) =>
  Object.keys(labels) as [keyof T & string, ...(keyof T & string)[]];

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => (value === '' ? null : value))
    .nullable()
    .optional()
    .transform((value) => value ?? null);

const requiredText = (max: number) => z.string().trim().min(1).max(max);

const optionalNumber = (schema: z.ZodNumber) =>
  z
    .union([z.literal(''), z.coerce.number().pipe(schema)])
    .optional()
    .transform((value) => (value === '' || value === undefined ? null : value));

/** A date the person picked: YYYY-MM-DD. */
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const optionalDate = z
  .union([z.literal(''), isoDate])
  .optional()
  .transform((value) => (value ? value : null));

/** A moment from a date and an optional time, read in Colombia time (UTC-5). */
const colombiaMoment = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/)
  .transform((value) => {
    const [date, time = '09:00'] = value.split('T');
    return new Date(`${date}T${time}:00-05:00`).toISOString();
  });
const optionalMoment = z
  .union([z.literal(''), colombiaMoment])
  .optional()
  .transform((value) => (value ? value : null));

export const creatorSchema = z.object({
  name: requiredText(200),
  email: z
    .union([z.literal(''), z.email().max(254)])
    .optional()
    .transform((value) => (value ? value : null)),
  phone: optionalText(40),
  country: z
    .union([
      z.literal(''),
      z
        .string()
        .trim()
        .toUpperCase()
        .regex(/^[A-Z]{2}$/),
    ])
    .optional()
    .transform((value) => (value ? value : null)),
  score: optionalNumber(z.number().int().min(0).max(MAX_SCORE)),
  signals: optionalText(4000),
  message_angle: optionalText(1000),
  message_version: z
    .union([z.literal(''), z.enum(keys(MESSAGE_VERSIONS))])
    .optional()
    .transform((value) => (value ? value : null)),
  audience_notes: optionalText(4000),
  source: optionalText(200),
  notes: optionalText(4000),
  next_step: optionalText(500),
  next_follow_up_at: optionalMoment,
});
export type CreatorInput = z.infer<typeof creatorSchema>;

export const stateSchema = z.object({
  id: z.uuid(),
  state: z.enum(keys(PIPELINE_STATES)),
  next_step: optionalText(500),
  next_follow_up_at: optionalMoment,
});

export const statusSchema = z.object({
  id: z.uuid(),
  status: z.enum(keys(CREATOR_STATUSES)),
  status_reason: optionalText(500),
});

export const channelSchema = z.object({
  creator_id: z.uuid(),
  platform: z.enum(keys(PLATFORMS)),
  handle: requiredText(200),
  url: z
    .union([z.literal(''), z.url({ protocol: /^https?$/ })])
    .optional()
    .transform((value) => (value ? value : null)),
  followers: optionalNumber(z.number().int().min(0)),
  is_primary: z
    .union([z.literal('on'), z.literal('true'), z.literal(''), z.literal('false')])
    .optional()
    .transform((value) => value === 'on' || value === 'true'),
});

export const nichesSchema = z.object({
  creator_id: z.uuid(),
  niches: z
    .array(z.string().trim().min(1).max(100))
    .max(3)
    .transform((names) => [...new Set(names)]),
});

export const contactSchema = z.object({
  creator_id: z.uuid(),
  channel: z.enum(keys(CONTACT_CHANNELS)),
  direction: z.enum(keys(CONTACT_DIRECTIONS)),
  occurred_at: z
    .union([z.literal(''), colombiaMoment])
    .optional()
    .transform((value) => (value ? value : new Date().toISOString())),
  summary: requiredText(4000),
  next_follow_up_at: optionalMoment,
});

export const demoSchema = z.object({
  creator_id: z.uuid(),
  url: z.url({ protocol: /^https$/ }),
  video_url: z
    .union([z.literal(''), z.url({ protocol: /^https$/ })])
    .optional()
    .transform((value) => (value ? value : null)),
  status: z.enum(keys(DEMO_STATUSES)),
  sent_at: optionalMoment,
  notes: optionalText(4000),
});

export const machineSchema = z
  .object({
    name: requiredText(200),
    face: z.enum(keys(FACES)),
    creator_id: z
      .union([z.literal(''), z.uuid()])
      .optional()
      .transform((value) => (value ? value : null)),
    status: z.enum(keys(MACHINE_STATUSES)).optional().default('planning'),
    niche: optionalText(200),
    product: optionalText(200),
    activation_on: optionalDate,
    notes: optionalText(4000),
  })
  .refine((m) => m.face !== 'creator' || m.creator_id !== null, {
    path: ['creator_id'],
    message: 'Una máquina con cara de creador necesita el creador.',
  });

export const machineStepSchema = z.object({
  id: z.uuid(),
  machine_id: z.uuid(),
  status: z.enum(keys(STEP_STATUSES)),
  deliverable_url: z
    .union([z.literal(''), z.url({ protocol: /^https?$/ })])
    .optional()
    .transform((value) => (value ? value : null)),
  notes: optionalText(4000),
});

export const meetingSchema = z
  .object({
    creator_id: z.uuid(),
    kind: z.enum(keys(MEETING_KINDS)),
    status: z.enum(keys(MEETING_STATUSES)),
    scheduled_on: isoDate,
    scheduled_time: z
      .union([z.literal(''), z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)])
      .optional(),
    duration_minutes: optionalNumber(z.number().int().min(1).max(600)),
    notes: optionalText(4000),
    outcome: optionalText(4000),
  })
  .transform(({ scheduled_on, scheduled_time, ...meeting }) => ({
    ...meeting,
    scheduled_at: new Date(`${scheduled_on}T${scheduled_time || '09:00'}:00-05:00`).toISOString(),
  }));

const currency = z.enum(keys(CURRENCIES));

export const proposalSchema = z
  .object({
    creator_id: z.uuid(),
    model: z.enum(keys(COLLABORATION_MODELS)),
    revenue_share_percent: optionalNumber(z.number().gt(0).max(100)),
    fixed_fee: optionalNumber(z.number().min(0)),
    currency: z
      .union([z.literal(''), currency])
      .optional()
      .transform((value) => (value ? value : null)),
    status: z.enum(keys(PROPOSAL_STATUSES)),
    notes: optionalText(4000),
  })
  .refine((p) => p.model === 'fixed_fee' || p.revenue_share_percent !== null, {
    path: ['revenue_share_percent'],
    message: 'Escribe el porcentaje de participación.',
  })
  .refine((p) => p.model === 'revenue_share' || (p.fixed_fee !== null && p.currency !== null), {
    path: ['fixed_fee'],
    message: 'Escribe la tarifa y su moneda.',
  });

export const collaborationSchema = z.object({
  id: z.uuid(),
  status: z.enum(keys(COLLABORATION_STATUSES)),
  phase: z.enum(keys(PROJECT_PHASES)),
  notes: optionalText(4000),
});

export const launchSchema = z.object({
  collaboration_id: z.uuid(),
  name: requiredText(200),
  phase: z.enum(keys(PROJECT_PHASES)),
  status: z.enum(keys(LAUNCH_STATUSES)),
  starts_on: optionalDate,
  ends_on: optionalDate,
  notes: optionalText(4000),
});

export const revenueSchema = z.object({
  collaboration_id: z.uuid(),
  launch_id: z
    .union([z.literal(''), z.uuid()])
    .optional()
    .transform((value) => (value ? value : null)),
  kind: z.enum(keys(REVENUE_KINDS)),
  occurred_on: isoDate,
  amount: z.coerce.number().min(0).max(999_999_999_999),
  currency,
  notes: optionalText(4000),
});

/** Turns zod issues into one Spanish message per field, for the form. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? 'form');
    errors[field] ??= issue.code === 'custom' ? issue.message : 'Revisa este campo.';
  }
  return errors;
}

/** Reads a FormData into a plain object; repeated names become arrays. */
export function formObject(form: FormData): Record<string, string | string[]> {
  const out: Record<string, string | string[]> = {};
  for (const [name, value] of form.entries()) {
    if (typeof value !== 'string') continue;
    const current = out[name];
    if (current === undefined) out[name] = value;
    else out[name] = Array.isArray(current) ? [...current, value] : [current, value];
  }
  return out;
}
