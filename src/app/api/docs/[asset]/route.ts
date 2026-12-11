import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { absolutePath } from 'swagger-ui-dist';
import { isAdmin } from '@/lib/auth/session';
import { notFound } from '@/lib/openapi';

export const dynamic = 'force-dynamic';

const initializer = `window.ui = SwaggerUIBundle({
  url: '/api/openapi.json',
  dom_id: '#swagger-ui',
  deepLinking: true,
});
`;

/** The only files this route serves: two from swagger-ui-dist and the initializer. */
const assets: Record<string, { type: string; file?: string; body?: string }> = {
  'swagger-ui.css': { type: 'text/css; charset=utf-8', file: 'swagger-ui.css' },
  'swagger-ui-bundle.js': { type: 'text/javascript; charset=utf-8', file: 'swagger-ui-bundle.js' },
  'swagger-initializer.js': { type: 'text/javascript; charset=utf-8', body: initializer },
};

/** Swagger UI's own files, for the admin only; anything else does not exist. */
export async function GET(_request: Request, ctx: { params: Promise<{ asset: string }> }) {
  const { asset } = await ctx.params;
  const entry = Object.hasOwn(assets, asset) ? assets[asset] : undefined;
  if (!entry || !(await isAdmin())) return notFound();
  const body = entry.body ?? (await readFile(path.join(absolutePath(), entry.file!)));
  return new Response(body, {
    headers: { 'Content-Type': entry.type, 'Cache-Control': 'private, max-age=3600' },
  });
}
