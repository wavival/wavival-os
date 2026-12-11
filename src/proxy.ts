import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { authStep, routeAccess } from '@/lib/auth/access';
import { readEnv } from '@/lib/env';

/**
 * Runs before every page: refreshes the Supabase session cookies, validates
 * the user against Auth and sends each request to the sign-in step it is on
 * (src/lib/auth/access.ts).
 */
export async function proxy(request: NextRequest) {
  const env = readEnv();
  let response = NextResponse.next({ request });

  const supabase = createServerClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet, headers) => {
        for (const { name, value } of toSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of toSet) response.cookies.set(name, value, options);
        for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const levels = user ? (await supabase.auth.mfa.getAuthenticatorAssuranceLevel()).data : null;
  const step = authStep({
    user,
    currentLevel: levels?.currentLevel ?? null,
    nextLevel: levels?.nextLevel ?? null,
  });

  const access = routeAccess(request.nextUrl.pathname, step);
  if (access.action === 'next') return response;

  // Redirect on the host the browser used (next dev would put its own bind
  // address), so the session cookies follow the redirect.
  const host = request.headers.get('host') ?? request.nextUrl.host;
  const redirect = NextResponse.redirect(
    new URL(access.to, `${request.nextUrl.protocol}//${host}`),
  );
  for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
  return redirect;
}

export const config = {
  // Everything but Next.js assets and files with an extension (fonts, icons).
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.[a-zA-Z0-9]+$).*)'],
};
