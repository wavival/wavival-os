import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { parse } from 'yaml';

vi.mock('server-only', () => ({}));

let admin = false;
vi.mock('@/lib/auth/session', () => ({ isAdmin: async () => admin }));

const root = process.cwd();
const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

/** Every route handler under src/app, as its URL path and the methods it exports. */
function routeHandlers(dir = path.join(root, 'src/app')): Map<string, string[]> {
  const found = new Map<string, string[]>();
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      for (const [route, methods] of routeHandlers(full)) found.set(route, methods);
    } else if (entry.name === 'route.ts') {
      const url = path
        .relative(path.join(root, 'src/app'), dir)
        .split(path.sep)
        .filter((segment) => !/^\(.*\)$/.test(segment))
        .map((segment) => segment.replace(/^\[(.+)\]$/, '{$1}'))
        .join('/');
      const source = readFileSync(full, 'utf8');
      const methods = METHODS.filter((m) =>
        new RegExp(`export (async )?function ${m}\\b|export const ${m}\\b`).test(source),
      );
      found.set(`/${url}`, methods);
    }
  }
  return found;
}

const document = parse(readFileSync(path.join(root, 'openapi.yaml'), 'utf8'));

describe('openapi.yaml', () => {
  it('is OpenAPI 3.1 with the version placeholder', () => {
    expect(document.openapi).toBe('3.1.0');
    expect(document.info.version).toBe('0.0.0-placeholder');
  });

  it('lists exactly the route handlers of src/app, with their methods (drift test)', () => {
    const fromCode = Object.fromEntries(
      [...routeHandlers()].map(([url, methods]) => [url, methods.sort()]),
    );
    const fromDocument = Object.fromEntries(
      Object.entries(document.paths as Record<string, object>).map(([url, operations]) => [
        url,
        Object.keys(operations)
          .map((m) => m.toUpperCase())
          .filter((m) => METHODS.includes(m))
          .sort(),
      ]),
    );
    expect(fromDocument).toEqual(fromCode);
  });
});

describe('reference routes', () => {
  beforeEach(() => {
    admin = false;
  });

  const params = (asset: string) => ({ params: Promise.resolve({ asset }) });

  it('answer 404 to anyone but the admin', async () => {
    const { GET: json } = await import('@/app/api/openapi.json/route');
    const { GET: docs } = await import('@/app/api/docs/route');
    const { GET: asset } = await import('@/app/api/docs/[asset]/route');
    expect((await json()).status).toBe(404);
    expect((await docs()).status).toBe(404);
    expect((await asset(new Request('http://x'), params('swagger-ui.css'))).status).toBe(404);
  });

  it('serve the document with the build version to the admin', async () => {
    admin = true;
    vi.stubEnv('APP_VERSION', '1.2.3');
    const { GET } = await import('@/app/api/openapi.json/route');
    const answer = await GET();
    expect(answer.status).toBe(200);
    const body = await answer.json();
    expect(body.info.version).toBe('1.2.3');
    expect(Object.keys(body.paths)).toEqual(Object.keys(document.paths));
    vi.unstubAllEnvs();
  });

  it('serve Swagger UI from the app itself, never a CDN', async () => {
    admin = true;
    const { GET } = await import('@/app/api/docs/route');
    const html = await (await GET()).text();
    expect(html).toContain('/api/docs/swagger-ui-bundle.js');
    expect(html).not.toMatch(/https?:\/\//);
  });

  it('serve only the allowlisted files', async () => {
    admin = true;
    const { GET } = await import('@/app/api/docs/[asset]/route');
    const css = await GET(new Request('http://x'), params('swagger-ui.css'));
    expect(css.status).toBe(200);
    expect(css.headers.get('Content-Type')).toContain('text/css');
    for (const name of ['index.html', '..%2Fpackage.json', 'constructor', '__proto__']) {
      expect((await GET(new Request('http://x'), params(name))).status).toBe(404);
    }
  });
});
