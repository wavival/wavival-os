import 'server-only';

/**
 * Official TRM (COP per USD) certified by the Superintendencia Financiera,
 * from its open dataset on datos.gov.co. A rate is valid for a range of days
 * (weekends and holidays keep the previous one), so the query asks for the
 * row whose range holds the day.
 */
export const TRM_SOURCE = 'https://www.datos.gov.co/resource/32sa-8pi3.json';

type Row = { valor?: string; vigenciadesde?: string; vigenciahasta?: string };

export function trmQuery(day: string): string {
  const at = `${day}T00:00:00.000`;
  const params = new URLSearchParams({
    $select: 'valor,vigenciadesde,vigenciahasta',
    $where: `vigenciadesde <= '${at}' AND vigenciahasta >= '${at}'`,
    $limit: '1',
  });
  return `${TRM_SOURCE}?${params}`;
}

/** The TRM of `day` (YYYY-MM-DD), rounded to cents; throws when there is none. */
export async function officialTrm(day: string, fetcher: typeof fetch = fetch): Promise<number> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error(`Invalid day: ${day}`);
  const response = await fetcher(trmQuery(day), {
    headers: { accept: 'application/json' },
    next: { revalidate: 86_400 },
    signal: AbortSignal.timeout(8_000),
  } as RequestInit);
  if (!response.ok) throw new Error(`TRM source answered ${response.status}`);
  const rows = (await response.json()) as Row[];
  const value = Number(rows[0]?.valor);
  if (!Number.isFinite(value) || value <= 0) throw new Error(`No TRM for ${day}`);
  return Math.round(value * 100) / 100;
}

/** Today's date in Colombia (UTC-5), YYYY-MM-DD. */
export function colombiaToday(now: Date = new Date()): string {
  return new Date(now.getTime() - 5 * 3_600_000).toISOString().slice(0, 10);
}
