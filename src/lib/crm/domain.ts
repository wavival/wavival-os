/**
 * Values of the crm enums (supabase/migrations) with their Spanish labels, in
 * process order. tests/domain.test.ts fails when they drift from the schema.
 */

export const PIPELINE_STATES = {
  to_study: 'Por estudiar',
  warming: 'Calentando',
  ready_to_send: 'Listo para enviar',
  sent: 'Enviado',
  follow_up_1: 'Seguimiento 1',
  follow_up_2: 'Seguimiento 2',
  replied: 'Respondió',
  demo_sent: 'Demo enviada',
  call_scheduled: 'Llamada agendada',
  proposal_sent: 'Propuesta enviada',
  partner: 'Socio',
  discarded: 'Descartado',
} as const;

export const MESSAGE_VERSIONS = { A: 'Versión A', B: 'Versión B' } as const;

export const CREATOR_STATUSES = {
  open: 'En proceso',
  won: 'Socio',
  lost: 'Dijo que no',
  discarded: 'Descartado',
} as const;

export const PROJECT_PHASES = {
  audience_research: 'Investigación y validación de audiencia',
  offer: 'Oferta irresistible',
  narrative: 'Narrativa estratégica',
  warm_up: 'Precalentamiento',
  acquisition: 'Captación',
  sales_presentation: 'Presentación comercial',
  conversion: 'Conversión y cierre',
  analysis: 'Análisis y optimización',
} as const;

export const PLATFORMS = {
  instagram: 'Instagram',
  youtube: 'YouTube',
  tiktok: 'TikTok',
  x: 'X',
  linkedin: 'LinkedIn',
  facebook: 'Facebook',
  podcast: 'Pódcast',
  newsletter: 'Newsletter',
  website: 'Sitio web',
  other: 'Otra',
} as const;

export const CONTACT_CHANNELS = {
  instagram_dm: 'Mensaje de Instagram',
  email: 'Correo',
  whatsapp: 'WhatsApp',
  linkedin: 'LinkedIn',
  tiktok_dm: 'Mensaje de TikTok',
  x_dm: 'Mensaje de X',
  phone: 'Llamada',
  other: 'Otro',
} as const;

export const CONTACT_DIRECTIONS = { outbound: 'Enviado', inbound: 'Respuesta' } as const;

export const DEMO_STATUSES = {
  draft: 'Borrador',
  sent: 'Enviada',
  viewed: 'Vista',
  replied: 'Respondida',
} as const;

export const MEETING_KINDS = {
  discovery: 'Descubrimiento y diagnóstico',
  scope: 'Definición de alcance',
  follow_up: 'Seguimiento',
  other: 'Otra',
} as const;

export const MEETING_STATUSES = {
  scheduled: 'Agendada',
  held: 'Realizada',
  no_show: 'No asistió',
  cancelled: 'Cancelada',
} as const;

export const COLLABORATION_MODELS = {
  revenue_share: 'Participación en ingresos',
  fixed_fee: 'Tarifa fija',
  hybrid: 'Híbrido',
} as const;

export const PROPOSAL_STATUSES = {
  draft: 'Borrador',
  sent: 'Enviada',
  accepted: 'Aceptada',
  rejected: 'Rechazada',
} as const;

export const COLLABORATION_STATUSES = {
  onboarding: 'Incorporación',
  active: 'Activa',
  paused: 'Pausada',
  finished: 'Finalizada',
  cancelled: 'Cancelada',
} as const;

export const LAUNCH_STATUSES = {
  planned: 'Planeado',
  in_progress: 'En curso',
  finished: 'Finalizado',
  cancelled: 'Cancelado',
} as const;

export const CURRENCIES = { USD: 'Dólares (USD)', COP: 'Pesos colombianos (COP)' } as const;

export const REVENUE_KINDS = {
  gross_sales: 'Ventas brutas',
  our_share: 'Participación de Socio Invisible',
  expense: 'Gasto',
} as const;

export const FACES = {
  creator: 'Creador',
  self: 'Yo',
  avatar: 'Avatar de IA',
} as const;

export const MACHINE_STATUSES = {
  planning: 'En planeación',
  building: 'En construcción',
  live: 'Prendida',
  paused: 'Pausada',
  closed: 'Cerrada',
} as const;

export const STEP_STATUSES = {
  pending: 'Pendiente',
  in_progress: 'En curso',
  done: 'Hecho',
  skipped: 'Omitido',
} as const;

/** Postgres enum name of each label map. */
export const ENUMS = {
  pipeline_state: PIPELINE_STATES,
  message_version: MESSAGE_VERSIONS,
  creator_status: CREATOR_STATUSES,
  project_phase: PROJECT_PHASES,
  platform: PLATFORMS,
  contact_channel: CONTACT_CHANNELS,
  contact_direction: CONTACT_DIRECTIONS,
  demo_status: DEMO_STATUSES,
  meeting_kind: MEETING_KINDS,
  meeting_status: MEETING_STATUSES,
  collaboration_model: COLLABORATION_MODELS,
  proposal_status: PROPOSAL_STATUSES,
  collaboration_status: COLLABORATION_STATUSES,
  launch_status: LAUNCH_STATUSES,
  currency: CURRENCIES,
  revenue_kind: REVENUE_KINDS,
  face: FACES,
  machine_status: MACHINE_STATUSES,
  step_status: STEP_STATUSES,
} as const;

export type PipelineState = keyof typeof PIPELINE_STATES;
export type ProjectPhase = keyof typeof PROJECT_PHASES;
export type CreatorStatus = keyof typeof CREATOR_STATUSES;
export type Face = keyof typeof FACES;
export type MachineStatus = keyof typeof MACHINE_STATUSES;
export type StepStatus = keyof typeof STEP_STATUSES;

/** States of a creator still waiting for a reply to the current sequence. */
export const WAITING_STATES = ['sent', 'follow_up_1', 'follow_up_2'] as const;
/** States before the first message of the day's batch. */
export const PRE_CONTACT_STATES = ['to_study', 'warming', 'ready_to_send'] as const;
/** Follow-up days counted from the first message of a sequence. */
export const FOLLOW_UP_DAYS = [3, 7, 14] as const;
/** Day of the sequence after which a creator with no reply is discarded. */
export const DISCARD_AFTER_DAYS = 14;
/** New outbound contacts per channel per day the method allows. */
export const DAILY_CONTACT_CAP = { min: 20, max: 30 } as const;
/** Minimum score to keep a creator on the board. */
export const MIN_SCORE = 60;
export const MAX_SCORE = 130;
export const MAX_SUBNICHES = 3;
