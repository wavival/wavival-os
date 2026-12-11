/** Dates and figures as the owner reads them: Spanish, Colombia time. */

const ZONE = 'America/Bogota';

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return 'Sin fecha';
  const date = iso.length === 10 ? new Date(`${iso}T12:00:00-05:00`) : new Date(iso);
  return new Intl.DateTimeFormat('es-CO', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: ZONE,
  }).format(date);
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return 'Sin fecha';
  return new Intl.DateTimeFormat('es-CO', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: ZONE,
  }).format(new Date(iso));
}

/** The calendar day of `iso` in Colombia, YYYY-MM-DD. */
export function colombiaDay(iso: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: ZONE }).format(new Date(iso));
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('es-CO').format(value);
}

export function formatPercent(share: number | null): string {
  if (share === null) return 'Sin datos';
  return new Intl.NumberFormat('es-CO', { style: 'percent', maximumFractionDigits: 1 }).format(
    share,
  );
}
