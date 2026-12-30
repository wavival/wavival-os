// Imports the prospecting board (a CSV exported from the owner's spreadsheet)
// into crm.creators, with their channels, subniches, demo and board state.
// The file lives outside the repository: it holds third parties' personal
// data and is never committed.
//   DATABASE_URL comes from the env file.
//   pnpm prospects:import -- /path/to/tablero.csv [--dry-run]
//
// Header names are those of the board (docs/domain.md, "Prospecting"), in
// Spanish, case and accents ignored. Unknown columns are ignored. A row whose
// name and primary link already exist is skipped, so the import can be run
// again after fixing the spreadsheet.
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import postgres from 'postgres';

export const STATES = {
  'por estudiar': 'to_study',
  calentando: 'warming',
  'listo para enviar': 'ready_to_send',
  lista: 'ready_to_send',
  listo: 'ready_to_send',
  enviado: 'sent',
  contactado: 'sent',
  contactada: 'sent',
  'seguimiento 1': 'follow_up_1',
  'seguimiento 2': 'follow_up_2',
  respondio: 'replied',
  'demo enviada': 'demo_sent',
  'llamada agendada': 'call_scheduled',
  'propuesta enviada': 'proposal_sent',
  socio: 'partner',
  socia: 'partner',
  descartado: 'discarded',
  descartada: 'discarded',
};

/** Board column (normalized header) to the field the importer reads. */
export const COLUMNS = {
  nombre: 'name',
  'link principal': 'primary_link',
  canales: 'channels',
  puntaje: 'score',
  senales: 'signals',
  'angulo del mensaje': 'message_angle',
  angulo: 'message_angle',
  version: 'message_version',
  estado: 'state',
  'fecha 1er contacto': 'first_contact_at',
  'fecha primer contacto': 'first_contact_at',
  'proximo paso': 'next_step',
  'fecha proximo paso': 'next_follow_up_at',
  'link pagina demo': 'demo_url',
  notas: 'notes',
  correo: 'email',
  email: 'email',
  telefono: 'phone',
  pais: 'country',
  nicho: 'niches',
  subnichos: 'niches',
  seguidores: 'followers',
  fuente: 'source',
};

const PLATFORM_HOSTS = [
  ['instagram.com', 'instagram'],
  ['youtube.com', 'youtube'],
  ['youtu.be', 'youtube'],
  ['tiktok.com', 'tiktok'],
  ['x.com', 'x'],
  ['twitter.com', 'x'],
  ['linkedin.com', 'linkedin'],
  ['facebook.com', 'facebook'],
  ['spotify.com', 'podcast'],
  ['substack.com', 'newsletter'],
];

/** Lowercase, no accents, single spaces. */
export function normalize(text) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

/** Parses a CSV with quoted fields and CRLF or LF line ends into rows of strings. */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',' || c === ';') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(field);
      if (row.some((v) => v.trim() !== '')) rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  row.push(field);
  if (row.some((v) => v.trim() !== '')) rows.push(row);
  return rows;
}

/** The platform of a URL or handle, as crm.platform. */
export function platformOf(link) {
  const value = normalize(link);
  for (const [host, platform] of PLATFORM_HOSTS) if (value.includes(host)) return platform;
  if (value.startsWith('@')) return 'instagram';
  if (/^https?:\/\//.test(value)) return 'website';
  return 'other';
}

/** A date or a day in Colombia time as an ISO instant; null when empty or unreadable. */
export function moment(value) {
  const text = String(value ?? '').trim();
  if (!text) return null;
  let m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(text);
  if (!m) {
    const dmy = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{2}):(\d{2}))?/.exec(text);
    if (!dmy) return null;
    m = [text, dmy[3], dmy[2].padStart(2, '0'), dmy[1].padStart(2, '0'), dmy[4], dmy[5]];
  }
  const [, y, mo, d, h = '09', mi = '00'] = m;
  const date = new Date(`${y}-${mo}-${d}T${h}:${mi}:00-05:00`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/**
 * Turns one row of the board into what the importer writes. Returns
 * `{ problems }` when the row cannot be imported.
 */
export function mapRow(headers, values) {
  const get = (field) => {
    const index = headers.indexOf(field);
    return index === -1 ? '' : String(values[index] ?? '').trim();
  };
  const problems = [];
  const name = get('name');
  if (!name) problems.push('no name');
  const stateLabel = normalize(get('state'));
  const state = stateLabel ? STATES[stateLabel] : 'to_study';
  if (stateLabel && !state) problems.push(`unknown state "${get('state')}"`);
  const scoreText = get('score');
  const score = scoreText === '' ? null : Number(scoreText);
  if (score !== null && (!Number.isInteger(score) || score < 0 || score > 130)) {
    problems.push(`score "${scoreText}" is not 0 to 130`);
  }
  const versionText = get('message_version').toUpperCase();
  const message_version = versionText === 'A' || versionText === 'B' ? versionText : null;
  if (versionText && !message_version) problems.push(`version "${versionText}" is not A or B`);
  const email = get('email') || null;
  if (email && !/^[^\s@]+@[^\s@]+$/.test(email)) problems.push(`"${email}" is not an email`);
  const country = get('country').toUpperCase() || null;
  if (country && !/^[A-Z]{2}$/.test(country)) problems.push(`country "${country}" is not ISO-2`);
  const demo_url = get('demo_url') || null;
  if (demo_url && !/^https:\/\//.test(demo_url)) problems.push('demo link is not https');
  if (problems.length > 0) return { problems };

  const links = [get('primary_link'), ...get('channels').split(/[\s,;|]+/)]
    .map((link) => link.trim())
    .filter(Boolean);
  const followers = get('followers') ? Number(get('followers').replace(/[^\d]/g, '')) : null;
  const seen = new Set();
  const channels = [];
  for (const [index, link] of links.entries()) {
    const key = normalize(link);
    if (seen.has(key)) continue;
    seen.add(key);
    const isUrl = /^https?:\/\//.test(link);
    channels.push({
      platform: platformOf(link),
      handle: isUrl ? link.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '') : link,
      url: isUrl ? link : null,
      followers: index === 0 && Number.isFinite(followers) ? followers : null,
      is_primary: index === 0,
    });
  }
  const niches = [
    ...new Set(
      get('niches')
        .split(/[,;|/>→]+/)
        .map((n) => n.trim())
        .filter(Boolean),
    ),
  ].slice(0, 3);
  const first_contact_at = moment(get('first_contact_at'));
  return {
    creator: {
      name,
      email,
      phone: get('phone') || null,
      country,
      state,
      status: state === 'partner' ? 'won' : state === 'discarded' ? 'discarded' : 'open',
      score,
      signals: get('signals') || null,
      message_angle: get('message_angle') || null,
      message_version,
      source: get('source') || 'importación del tablero',
      first_contact_at,
      next_step: get('next_step') || null,
      next_follow_up_at: moment(get('next_follow_up_at')),
      notes: get('notes') || null,
    },
    channels,
    niches,
    demo_url,
  };
}

/** Reads the board text and returns the rows to import and the rows to skip. */
export function readBoard(text) {
  const [headerRow, ...dataRows] = parseCsv(text);
  if (!headerRow)
    return { headers: [], rows: [], skipped: [{ line: 1, problems: ['empty file'] }] };
  const headers = headerRow.map((h) => COLUMNS[normalize(h)] ?? null);
  if (!headers.includes('name')) {
    return { headers, rows: [], skipped: [{ line: 1, problems: ['no "Nombre" column'] }] };
  }
  const rows = [];
  const skipped = [];
  dataRows.forEach((values, index) => {
    const mapped = mapRow(headers, values);
    if ('problems' in mapped) skipped.push({ line: index + 2, problems: mapped.problems });
    else rows.push({ line: index + 2, ...mapped });
  });
  return { headers, rows, skipped };
}

/** Writes the rows in one transaction; returns what it inserted and what already existed. */
export async function importRows(sql, rows, { dryRun = false, log = console.log } = {}) {
  const result = { inserted: 0, existing: 0 };
  await sql
    .begin(async (tx) => {
      for (const row of rows) {
        const primary = row.channels.find((c) => c.is_primary);
        const existing = primary
          ? await tx`
            select c.id from crm.creators c
            join crm.creator_channels ch on ch.creator_id = c.id
            where lower(c.name) = lower(${row.creator.name}) and ch.handle = ${primary.handle}
            limit 1`
          : await tx`select id from crm.creators where lower(name) = lower(${row.creator.name}) limit 1`;
        if (existing.length > 0) {
          result.existing += 1;
          continue;
        }
        const [{ id }] = await tx`insert into crm.creators ${tx(row.creator)} returning id`;
        for (const channel of row.channels) {
          await tx`insert into crm.creator_channels ${tx({ ...channel, creator_id: id })}
                 on conflict do nothing`;
        }
        for (const name of row.niches) {
          const [niche] = await tx`
          insert into crm.niches (name) values (${name})
          on conflict (name) do update set name = excluded.name returning id`;
          await tx`insert into crm.creator_niches values (${id}, ${niche.id}) on conflict do nothing`;
        }
        if (row.demo_url) {
          const sent = ['demo_sent', 'call_scheduled', 'proposal_sent', 'partner'].includes(
            row.creator.state,
          );
          await tx`insert into crm.demos (creator_id, url, status, sent_at)
                 values (${id}, ${row.demo_url}, ${sent ? 'sent' : 'draft'},
                         ${sent ? row.creator.first_contact_at : null})`;
        }
        result.inserted += 1;
        log(`Line ${row.line}: ${row.creator.name} (${row.creator.state}).`);
      }
      if (dryRun) throw new DryRun();
    })
    .catch((error) => {
      if (!(error instanceof DryRun)) throw error;
    });
  return result;
}

class DryRun extends Error {}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2).filter((a) => a !== '--');
  const dryRun = args.includes('--dry-run');
  const file = args.find((a) => !a.startsWith('--'));
  const url = process.env.DATABASE_URL;
  if (!file || !url) {
    console.error('Usage: DATABASE_URL=... pnpm prospects:import -- <board.csv> [--dry-run]');
    process.exit(1);
  }
  const { rows, skipped } = readBoard(await readFile(file, 'utf8'));
  for (const skip of skipped)
    console.error(`Line ${skip.line} skipped: ${skip.problems.join('; ')}.`);
  const sql = postgres(url, { max: 1, onnotice: () => {} });
  try {
    const result = await importRows(sql, rows, { dryRun });
    console.log(
      `${dryRun ? 'Dry run: would insert' : 'Inserted'} ${result.inserted}, already there ${result.existing}, skipped ${skipped.length}.`,
    );
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  } finally {
    await sql.end();
  }
}
