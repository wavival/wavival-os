import { createHmac } from 'node:crypto';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';

const load = (name: string) => import(/* @vite-ignore */ path.join(process.cwd(), 'scripts', name));

describe('supabase:keys', async () => {
  const { signRoleKey, roleKeys } = await load('supabase-keys.mjs');
  const secret = 'a-local-secret-with-at-least-32-chars';

  it('signs an HS256 key with the role and JWT_SECRET', () => {
    const [header, payload, signature] = signRoleKey('anon', secret, 1000).split('.');
    expect(JSON.parse(Buffer.from(payload, 'base64url').toString())).toMatchObject({
      role: 'anon',
      iss: 'supabase',
      iat: 1000,
    });
    const expected = createHmac('sha256', secret)
      .update(`${header}.${payload}`)
      .digest('base64url');
    expect(signature).toBe(expected);
  });

  it('runs only in local and dev, with a long enough secret', () => {
    expect(roleKeys({ APP_ENV: 'prod', JWT_SECRET: secret })).toHaveProperty('error');
    expect(roleKeys({ APP_ENV: 'local', JWT_SECRET: 'short' })).toHaveProperty('error');
    expect(roleKeys({ APP_ENV: 'dev', JWT_SECRET: secret })).toHaveProperty('serviceRole');
  });
});

describe('owner:create', async () => {
  const { validateOwnerInput, createOwner } = await load('create-owner.mjs');
  const valid = {
    email: 'owner@wavival.localhost',
    password: 'a-long-password',
    url: 'http://gateway:8080',
    serviceRoleKey: 'key',
  };

  it('accepts complete input', () => {
    expect(validateOwnerInput(valid)).toEqual([]);
  });

  it('refuses a short password and a missing key', () => {
    const problems = validateOwnerInput({ ...valid, password: 'short', serviceRoleKey: '' });
    expect(problems).toHaveLength(2);
  });

  it('creates a confirmed account with the owner role', async () => {
    const createUser = vi.fn(async () => ({ data: { user: { id: 'u1' } }, error: null }));
    const id = await createOwner({ auth: { admin: { createUser } } }, valid);
    expect(id).toBe('u1');
    expect(createUser).toHaveBeenCalledWith({
      email: valid.email,
      password: valid.password,
      email_confirm: true,
      app_metadata: { role: 'owner' },
    });
  });

  it('reports a refusal from Supabase', async () => {
    const createUser = async () => ({ data: null, error: { message: 'already registered' } });
    await expect(createOwner({ auth: { admin: { createUser } } }, valid)).rejects.toThrow(
      /already registered/,
    );
  });
});

describe('prospects:import', async () => {
  const { parseCsv, readBoard, mapRow, moment, platformOf, importRows } =
    await load('import-prospects.mjs');
  const csv = [
    'Nombre,Link principal,Canales,Puntaje,Señales,Ángulo del mensaje,Versión,Estado,Fecha 1er contacto,Próximo paso,Fecha próximo paso,Link página demo,Notas,Subnichos',
    '"Dra. Paula Restrepo",https://instagram.com/dra.paula,"https://youtube.com/@drapaula, paula@clinica.co",92,"Pauta sin VSL (biblioteca, 28 dic)",Plato de 3 colores,A,Seguimiento 1,2026-12-28,Seguimiento día 7,04/01/2027,,"Dice ""interesante""",Salud > Insulina',
    'Sin estado,@alguien,,,,,,,,,,,,',
    'Mal puntaje,@otro,,999,,,,Enviado,,,,,,',
    ',https://x.com/nadie,,,,,,,,,,,,',
  ].join('\r\n');

  it('parses quoted fields, escaped quotes and CRLF', () => {
    const rows = parseCsv(csv);
    expect(rows).toHaveLength(5);
    expect(rows[1]![12]).toBe('Dice "interesante"');
  });

  it('reads the board columns by their Spanish names and maps the state', () => {
    const { rows, skipped } = readBoard(csv);
    expect(rows.map((r: { line: number }) => r.line)).toEqual([2, 3]);
    expect(skipped).toEqual([
      { line: 4, problems: ['score "999" is not 0 to 130'] },
      { line: 5, problems: ['no name'] },
    ]);
    const paula = rows[0]!;
    expect(paula.creator).toMatchObject({
      name: 'Dra. Paula Restrepo',
      state: 'follow_up_1',
      status: 'open',
      score: 92,
      message_version: 'A',
      first_contact_at: '2026-12-28T14:00:00.000Z',
      next_follow_up_at: '2027-01-04T14:00:00.000Z',
      notes: 'Dice "interesante"',
      source: 'importación del tablero',
    });
    expect(paula.channels).toEqual([
      {
        platform: 'instagram',
        handle: 'instagram.com/dra.paula',
        url: 'https://instagram.com/dra.paula',
        followers: null,
        is_primary: true,
      },
      {
        platform: 'youtube',
        handle: 'youtube.com/@drapaula',
        url: 'https://youtube.com/@drapaula',
        followers: null,
        is_primary: false,
      },
      {
        platform: 'other',
        handle: 'paula@clinica.co',
        url: null,
        followers: null,
        is_primary: false,
      },
    ]);
    expect(paula.niches).toEqual(['Salud', 'Insulina']);
    expect(rows[1]!.creator).toMatchObject({ name: 'Sin estado', state: 'to_study' });
  });

  it('refuses an unknown state, a bad version and a non-https demo', () => {
    const headers = ['name', 'state', 'message_version', 'demo_url'];
    expect(mapRow(headers, ['Ana', 'En espera', 'C', 'http://demo'])).toEqual({
      problems: [
        'unknown state "En espera"',
        'version "C" is not A or B',
        'demo link is not https',
      ],
    });
  });

  it('reads dates as Colombia days and platforms from links', () => {
    expect(moment('2026-12-28')).toBe('2026-12-28T14:00:00.000Z');
    expect(moment('28/12/2026 18:30')).toBe('2026-12-28T23:30:00.000Z');
    expect(moment('ayer')).toBeNull();
    expect(
      ['https://tiktok.com/@x', '@ana', 'https://miweb.co', 'correo@x.co'].map(platformOf),
    ).toEqual(['tiktok', 'instagram', 'website', 'other']);
  });

  it('skips creators already on the board and rolls back a dry run', async () => {
    const queries: string[] = [];
    const tx = Object.assign((strings: readonly string[] | object, ...values: unknown[]) => {
      if (!Array.isArray(strings)) return strings;
      const text = (strings as readonly string[]).join('?');
      queries.push(text.replace(/\s+/g, ' ').trim());
      if (text.includes('select c.id from crm.creators'))
        return values[0] === 'Ya Existe' ? [{ id: 'old' }] : [];
      if (text.includes('insert into crm.creators')) return [{ id: 'new' }];
      if (text.includes('insert into crm.niches')) return [{ id: 'n1' }];
      return [];
    }, {});
    let rolledBack = false;
    const sql = {
      begin: async (fn: (tx: unknown) => Promise<void>) => {
        try {
          await fn(tx);
        } catch (error) {
          rolledBack = true;
          throw error;
        }
      },
    };
    const { rows } = readBoard(
      [
        'Nombre,Link principal,Estado,Link página demo',
        'Ya Existe,@ya,Enviado,',
        'Nueva,@nueva,Demo enviada,https://demo.co/nueva',
      ].join('\n'),
    );
    const result = await importRows(sql, rows, { dryRun: true, log: () => {} });
    expect(result).toEqual({ inserted: 1, existing: 1 });
    expect(rolledBack).toBe(true);
    expect(queries.filter((q) => q.startsWith('insert into crm.creators'))).toHaveLength(1);
    expect(queries.some((q) => q.startsWith('insert into crm.demos'))).toBe(true);
  });
});
