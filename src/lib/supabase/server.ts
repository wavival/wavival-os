import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { readEnv } from '@/lib/env';

/**
 * Supabase client acting as the signed-in person, for server components,
 * server actions and route handlers. The session lives in HttpOnly cookies;
 * the browser never talks to Supabase.
 */
export async function createClient() {
  const env = readEnv();
  const store = await cookies();
  return createServerClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (toSet) => {
        try {
          for (const { name, value, options } of toSet) store.set(name, value, options);
        } catch {
          // A server component cannot set cookies; the proxy already refreshed them.
        }
      },
    },
  });
}
