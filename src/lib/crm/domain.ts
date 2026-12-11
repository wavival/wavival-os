/**
 * Values of the crm enums (supabase/migrations) with their Spanish labels, in
 * process order. tests/domain.test.ts fails when they drift from the schema.
 */

export const COMMERCIAL_STAGES = {
  prospecting: 'Prospección e identificación',
  qualification: 'Investigación y cualificación',
  first_contact: 'Contacto inicial',
  follow_up: 'Seguimiento comercial',
  loom_proposal: 'Propuesta estratégica (Loom)',
  discovery_meeting: 'Reunión de descubrimiento y diagnóstico',
  scope_definition: 'Alcance y modelo de colaboración',
  agreement: 'Acuerdo y formalización',
  onboarding: 'Incorporación al proyecto',
} as const;

export const CREATOR_STATUSES = {
  open: 'En proceso',
  won: 'Colaboración cerrada',
  lost: 'Perdido',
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

export const LOOM_STATUSES = {
  draft: 'Borrador',
  sent: 'Enviado',
  viewed: 'Visto',
  replied: 'Respondido',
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

/** Postgres enum name of each label map. */
export const ENUMS = {
  commercial_stage: COMMERCIAL_STAGES,
  creator_status: CREATOR_STATUSES,
  project_phase: PROJECT_PHASES,
  platform: PLATFORMS,
  contact_channel: CONTACT_CHANNELS,
  contact_direction: CONTACT_DIRECTIONS,
  loom_status: LOOM_STATUSES,
  meeting_kind: MEETING_KINDS,
  meeting_status: MEETING_STATUSES,
  collaboration_model: COLLABORATION_MODELS,
  proposal_status: PROPOSAL_STATUSES,
  collaboration_status: COLLABORATION_STATUSES,
  launch_status: LAUNCH_STATUSES,
  currency: CURRENCIES,
  revenue_kind: REVENUE_KINDS,
} as const;

export type CommercialStage = keyof typeof COMMERCIAL_STAGES;
export type ProjectPhase = keyof typeof PROJECT_PHASES;
export type CreatorStatus = keyof typeof CREATOR_STATUSES;

/** Outbound contacts in a row with no reply after which a prospect is discarded. */
export const UNANSWERED_CONTACTS_LIMIT = 10;
export const MAX_SUBNICHES = 3;
