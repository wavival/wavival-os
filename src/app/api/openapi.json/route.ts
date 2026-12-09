import { isAdmin } from '@/lib/auth/session';
import { loadOpenApiDocument, notFound } from '@/lib/openapi';

export const dynamic = 'force-dynamic';

/** The OpenAPI document, for the admin only (API Reference Standard). */
export async function GET() {
  if (!(await isAdmin())) return notFound();
  return Response.json(await loadOpenApiDocument(), {
    headers: { 'Cache-Control': 'private, no-store' },
  });
}
