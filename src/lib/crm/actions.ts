'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { z } from 'zod';
import { isAdmin } from '@/lib/auth/session';
import {
  channelSchema,
  collaborationSchema,
  contactSchema,
  creatorSchema,
  demoSchema,
  fieldErrors,
  formObject,
  launchSchema,
  machineSchema,
  machineStepSchema,
  meetingSchema,
  nichesSchema,
  proposalSchema,
  revenueSchema,
  stateSchema,
  statusSchema,
} from '@/lib/crm/forms';
import { colombiaToday, officialTrm } from '@/lib/crm/trm';
import { createClient } from '@/lib/supabase/server';

/**
 * Writes of the CRM. Each action checks the owner with both factors before
 * touching the database, which checks it again (row level security), and
 * answers a state for useActionState: field errors or one generic message.
 */

export type ActionState = {
  ok?: boolean;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
};

const FAILED = 'No pudimos guardar el cambio. Inténtalo de nuevo en un momento.';
const DENIED = 'Tu sesión terminó. Vuelve a entrar.';
const NO_TRM = 'No encontramos la TRM oficial de ese día. Inténtalo de nuevo más tarde.';

async function crm() {
  return (await createClient()).schema('crm');
}

type Parsed<S extends z.ZodType> = { data: z.infer<S> } | { state: ActionState };

async function parse<S extends z.ZodType>(schema: S, form: FormData): Promise<Parsed<S>> {
  if (!(await isAdmin())) return { state: { error: DENIED } };
  const result = schema.safeParse(formObject(form));
  if (!result.success) {
    return {
      state: { error: 'Revisa los campos marcados.', fieldErrors: fieldErrors(result.error) },
    };
  }
  return { data: result.data };
}

function done(paths: string[], message: string): ActionState {
  for (const path of paths) revalidatePath(path);
  return { ok: true, message };
}

const creatorPaths = (id: string) => [
  '/',
  '/hoy',
  '/prospectos',
  `/prospectos/${id}`,
  '/pipeline',
  '/seguimientos',
  '/metricas',
];

export async function createCreator(_state: ActionState, form: FormData): Promise<ActionState> {
  const input = await parse(creatorSchema, form);
  if ('state' in input) return input.state;
  const { data, error } = await (
    await crm()
  )
    .from('creators')
    .insert(input.data)
    .select('id')
    .single();
  if (error) return { error: FAILED };
  revalidatePath('/prospectos');
  redirect(`/prospectos/${data.id}`);
}

export async function updateCreator(_state: ActionState, form: FormData): Promise<ActionState> {
  const id = String(form.get('id') ?? '');
  const input = await parse(creatorSchema, form);
  if ('state' in input) return input.state;
  const { error } = await (await crm()).from('creators').update(input.data).eq('id', id);
  if (error) return { error: FAILED };
  return done(creatorPaths(id), 'Datos guardados.');
}

/** Moves a creator on the board by hand; the database keeps the status in step. */
export async function moveState(_state: ActionState, form: FormData): Promise<ActionState> {
  const input = await parse(stateSchema, form);
  if ('state' in input) return input.state;
  const { id, ...values } = input.data;
  const { error } = await (await crm()).from('creators').update(values).eq('id', id);
  if (error) return { error: FAILED };
  return done(creatorPaths(id), 'Estado actualizado.');
}

/** Applies the day-14 rule to every waiting creator. Run from the Today page. */
export async function closeStaleSequences(): Promise<ActionState> {
  if (!(await isAdmin())) return { error: DENIED };
  const { data, error } = await (await crm()).rpc('discard_unanswered');
  if (error) return { error: FAILED };
  const count = Number(data ?? 0);
  return done(
    ['/', '/hoy', '/prospectos', '/pipeline', '/seguimientos', '/metricas'],
    count === 0
      ? 'Nadie llegó al día 14 sin responder.'
      : `${count} ${count === 1 ? 'prospecto descartado' : 'prospectos descartados'} por llegar al día 14 sin respuesta.`,
  );
}

export async function setStatus(_state: ActionState, form: FormData): Promise<ActionState> {
  const input = await parse(statusSchema, form);
  if ('state' in input) return input.state;
  const { id, ...values } = input.data;
  const { error } = await (await crm()).from('creators').update(values).eq('id', id);
  if (error) return { error: FAILED };
  return done(creatorPaths(id), 'Estado actualizado.');
}

export async function deleteCreator(_state: ActionState, form: FormData): Promise<ActionState> {
  if (!(await isAdmin())) return { error: DENIED };
  const id = String(form.get('id') ?? '');
  const { error } = await (await crm()).from('creators').delete().eq('id', id);
  if (error) return { error: 'No se puede eliminar un creador con una colaboración.' };
  revalidatePath('/prospectos');
  redirect('/prospectos');
}

export async function addChannel(_state: ActionState, form: FormData): Promise<ActionState> {
  const input = await parse(channelSchema, form);
  if ('state' in input) return input.state;
  const db = await crm();
  if (input.data.is_primary) {
    await db
      .from('creator_channels')
      .update({ is_primary: false })
      .eq('creator_id', input.data.creator_id);
  }
  const { error } = await db.from('creator_channels').insert(input.data);
  if (error) return { error: FAILED };
  return done(creatorPaths(input.data.creator_id), 'Canal agregado.');
}

export async function removeChannel(_state: ActionState, form: FormData): Promise<ActionState> {
  if (!(await isAdmin())) return { error: DENIED };
  const id = String(form.get('id') ?? '');
  const creator = String(form.get('creator_id') ?? '');
  const { error } = await (await crm()).from('creator_channels').delete().eq('id', id);
  if (error) return { error: FAILED };
  return done(creatorPaths(creator), 'Canal eliminado.');
}

/** Replaces the creator's subniches (up to three), creating the new names. */
export async function setNiches(_state: ActionState, form: FormData): Promise<ActionState> {
  if (!(await isAdmin())) return { error: DENIED };
  const raw = formObject(form);
  const result = nichesSchema.safeParse({
    creator_id: raw.creator_id,
    niches: [raw.niches ?? []].flat().filter(Boolean),
  });
  if (!result.success) {
    return {
      error: 'Un creador tiene como máximo 3 subnichos.',
      fieldErrors: fieldErrors(result.error),
    };
  }
  const { creator_id, niches } = result.data;
  const db = await crm();
  if (niches.length > 0) {
    const { error } = await db.from('niches').upsert(
      niches.map((name) => ({ name })),
      { onConflict: 'name', ignoreDuplicates: true },
    );
    if (error) return { error: FAILED };
  }
  const { data: ids, error: readError } = await db.from('niches').select('id').in('name', niches);
  if (readError) return { error: FAILED };
  const { error: clearError } = await db
    .from('creator_niches')
    .delete()
    .eq('creator_id', creator_id);
  if (clearError) return { error: FAILED };
  if (ids.length > 0) {
    const { error } = await db
      .from('creator_niches')
      .insert(ids.map((niche) => ({ creator_id, niche_id: niche.id })));
    if (error) return { error: FAILED };
  }
  return done(creatorPaths(creator_id), 'Subnichos guardados.');
}

/**
 * Records a touch. The database moves the creator on the board and schedules
 * the day 3, 7 and 14 follow-ups; a date given here overrides that schedule.
 */
export async function addContact(_state: ActionState, form: FormData): Promise<ActionState> {
  const input = await parse(contactSchema, form);
  if ('state' in input) return input.state;
  const { next_follow_up_at, ...contact } = input.data;
  const db = await crm();
  const { error } = await db.from('contacts').insert(contact);
  if (error) return { error: FAILED };
  if (next_follow_up_at) {
    const { error: dateError } = await db
      .from('creators')
      .update({ next_follow_up_at })
      .eq('id', contact.creator_id)
      .eq('status', 'open');
    if (dateError) return { error: FAILED };
  }
  return done(creatorPaths(contact.creator_id), 'Contacto registrado.');
}

/** Saves a demo page; marking it sent moves the creator to "Demo enviada". */
export async function addDemo(_state: ActionState, form: FormData): Promise<ActionState> {
  const input = await parse(demoSchema, form);
  if ('state' in input) return input.state;
  const values: Record<string, unknown> = { ...input.data };
  if (input.data.status !== 'draft' && !input.data.sent_at) {
    values.sent_at = new Date().toISOString();
  }
  const { error } = await (await crm()).from('demos').insert(values);
  if (error) return { error: FAILED };
  return done(creatorPaths(input.data.creator_id), 'Demo guardada.');
}

export async function updateDemoStatus(_state: ActionState, form: FormData): Promise<ActionState> {
  if (!(await isAdmin())) return { error: DENIED };
  const id = String(form.get('id') ?? '');
  const creator = String(form.get('creator_id') ?? '');
  const status = String(form.get('status') ?? '');
  if (!['draft', 'sent', 'viewed', 'replied'].includes(status)) return { error: FAILED };
  const now = new Date().toISOString();
  const values: Record<string, unknown> = { status };
  if (status === 'sent') values.sent_at = now;
  if (status === 'viewed') values.viewed_at = now;
  if (status === 'replied') values.replied_at = now;
  const { error } = await (await crm()).from('demos').update(values).eq('id', id);
  if (error) return { error: FAILED };
  return done(creatorPaths(creator), 'Demo actualizada.');
}

export async function addMeeting(_state: ActionState, form: FormData): Promise<ActionState> {
  const input = await parse(meetingSchema, form);
  if ('state' in input) return input.state;
  const { error } = await (await crm()).from('meetings').insert(input.data);
  if (error) return { error: FAILED };
  return done(creatorPaths(input.data.creator_id), 'Reunión guardada.');
}

export async function updateMeetingStatus(
  _state: ActionState,
  form: FormData,
): Promise<ActionState> {
  if (!(await isAdmin())) return { error: DENIED };
  const id = String(form.get('id') ?? '');
  const creator = String(form.get('creator_id') ?? '');
  const status = String(form.get('status') ?? '');
  if (!['scheduled', 'held', 'no_show', 'cancelled'].includes(status)) return { error: FAILED };
  const { error } = await (await crm()).from('meetings').update({ status }).eq('id', id);
  if (error) return { error: FAILED };
  return done(creatorPaths(creator), 'Reunión actualizada.');
}

export async function addProposal(_state: ActionState, form: FormData): Promise<ActionState> {
  const input = await parse(proposalSchema, form);
  if ('state' in input) return input.state;
  const values: Record<string, unknown> = { ...input.data };
  if (input.data.fixed_fee !== null) {
    try {
      values.trm = await officialTrm(colombiaToday());
    } catch {
      return { error: NO_TRM };
    }
  }
  if (input.data.status === 'sent') values.sent_at = new Date().toISOString();
  const { error } = await (await crm()).from('proposals').insert(values);
  if (error) return { error: FAILED };
  return done(creatorPaths(input.data.creator_id), 'Propuesta guardada.');
}

/**
 * Accepting a proposal closes the commercial process: the creator becomes a
 * partner and gets a collaboration tied to the proposal.
 */
export async function decideProposal(_state: ActionState, form: FormData): Promise<ActionState> {
  if (!(await isAdmin())) return { error: DENIED };
  const id = String(form.get('id') ?? '');
  const decision = String(form.get('decision') ?? '');
  if (decision !== 'accepted' && decision !== 'rejected') return { error: FAILED };
  const db = await crm();
  const { data: proposal, error } = await db
    .from('proposals')
    .update({ status: decision, decided_at: new Date().toISOString() })
    .eq('id', id)
    .select('id, creator_id')
    .single();
  if (error || !proposal) return { error: FAILED };
  if (decision === 'accepted') {
    const { error: creatorError } = await db
      .from('creators')
      .update({ state: 'partner' })
      .eq('id', proposal.creator_id);
    const { error: collaborationError } = await db
      .from('collaborations')
      .insert({ creator_id: proposal.creator_id, proposal_id: proposal.id });
    if (creatorError || collaborationError) return { error: FAILED };
    revalidatePath('/colaboraciones');
    revalidatePath('/maquinas');
  }
  return done(
    creatorPaths(proposal.creator_id),
    decision === 'accepted' ? 'Colaboración creada.' : 'Propuesta rechazada.',
  );
}

const collaborationPaths = (id: string) => ['/', '/colaboraciones', `/colaboraciones/${id}`];

export async function updateCollaboration(
  _state: ActionState,
  form: FormData,
): Promise<ActionState> {
  const input = await parse(collaborationSchema, form);
  if ('state' in input) return input.state;
  const { id, ...values } = input.data;
  const ended =
    values.status === 'finished' || values.status === 'cancelled' ? colombiaToday() : null;
  const { error } = await (
    await crm()
  )
    .from('collaborations')
    .update({ ...values, ended_on: ended })
    .eq('id', id);
  if (error) return { error: FAILED };
  return done(collaborationPaths(id), 'Colaboración actualizada.');
}

export async function addLaunch(_state: ActionState, form: FormData): Promise<ActionState> {
  const input = await parse(launchSchema, form);
  if ('state' in input) return input.state;
  const { starts_on, ends_on } = input.data;
  if (starts_on && ends_on && ends_on < starts_on) {
    return {
      error: 'Revisa los campos marcados.',
      fieldErrors: { ends_on: 'Termina antes de empezar.' },
    };
  }
  const { error } = await (await crm()).from('launches').insert(input.data);
  if (error) return { error: FAILED };
  return done(collaborationPaths(input.data.collaboration_id), 'Lanzamiento guardado.');
}

export async function updateLaunchPhase(_state: ActionState, form: FormData): Promise<ActionState> {
  if (!(await isAdmin())) return { error: DENIED };
  const id = String(form.get('id') ?? '');
  const collaboration = String(form.get('collaboration_id') ?? '');
  const phase = String(form.get('phase') ?? '');
  const status = String(form.get('status') ?? '');
  const { error } = await (await crm()).from('launches').update({ phase, status }).eq('id', id);
  if (error) return { error: FAILED };
  return done(collaborationPaths(collaboration), 'Lanzamiento actualizado.');
}

/** Records an amount with the official TRM of its day, frozen on the row. */
export async function addRevenue(_state: ActionState, form: FormData): Promise<ActionState> {
  const input = await parse(revenueSchema, form);
  if ('state' in input) return input.state;
  let trm: number;
  try {
    trm = await officialTrm(input.data.occurred_on);
  } catch {
    return { error: NO_TRM };
  }
  const { error } = await (await crm()).from('revenues').insert({ ...input.data, trm });
  if (error) return { error: FAILED };
  return done(collaborationPaths(input.data.collaboration_id), 'Monto registrado.');
}

const machinePaths = (id: string) => ['/', '/maquinas', `/maquinas/${id}`];

/**
 * Creates a sales machine. The database copies into it every step of the
 * course that applies to its face.
 */
export async function createMachine(_state: ActionState, form: FormData): Promise<ActionState> {
  const input = await parse(machineSchema, form);
  if ('state' in input) return input.state;
  const { data, error } = await (
    await crm()
  )
    .from('machines')
    .insert(input.data)
    .select('id')
    .single();
  if (error) return { error: FAILED };
  revalidatePath('/maquinas');
  redirect(`/maquinas/${data.id}`);
}

export async function updateMachine(_state: ActionState, form: FormData): Promise<ActionState> {
  const id = String(form.get('id') ?? '');
  const input = await parse(machineSchema, form);
  if ('state' in input) return input.state;
  const { error } = await (await crm()).from('machines').update(input.data).eq('id', id);
  if (error) return { error: FAILED };
  return done(machinePaths(id), 'Máquina guardada.');
}

/** Updates one step of a machine's checklist: status, deliverable link and notes. */
export async function updateMachineStep(_state: ActionState, form: FormData): Promise<ActionState> {
  const input = await parse(machineStepSchema, form);
  if ('state' in input) return input.state;
  const { id, machine_id, ...values } = input.data;
  const { error } = await (
    await crm()
  )
    .from('machine_steps')
    .update(values)
    .eq('id', id)
    .eq('machine_id', machine_id);
  if (error) return { error: FAILED };
  return done(machinePaths(machine_id), 'Paso actualizado.');
}
