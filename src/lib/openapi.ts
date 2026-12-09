import 'server-only';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { parse } from 'yaml';

/** The placeholder openapi.yaml carries in info.version; the build's version replaces it. */
export const VERSION_PLACEHOLDER = '0.0.0-placeholder';

/** The committed openapi.yaml as an object, with the release version in info.version. */
export async function loadOpenApiDocument(
  version = process.env.APP_VERSION ?? VERSION_PLACEHOLDER,
): Promise<Record<string, unknown>> {
  const source = await readFile(path.join(process.cwd(), 'openapi.yaml'), 'utf8');
  const document = parse(source) as { info: { version: string } } & Record<string, unknown>;
  document.info.version = version;
  return document;
}

/** The answer every reference route gives to anyone but the admin: the route does not exist. */
export function notFound(): Response {
  return new Response('Not Found', {
    status: 404,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
