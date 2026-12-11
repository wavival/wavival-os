// Prints the anon and service_role keys of the local Supabase stack, signed
// with JWT_SECRET (HS256), as the self-hosted Supabase stack expects them.
// Local and dev only: stg and prod keys come from the hosted project.
//   pnpm supabase:keys
import { createHmac } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const TEN_YEARS = 10 * 365 * 24 * 60 * 60;

function base64url(value) {
  return Buffer.from(value).toString('base64url');
}

/** Signs an HS256 JWT for a Supabase role. */
export function signRoleKey(role, secret, issuedAt = Math.floor(Date.now() / 1000)) {
  const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64url(
    JSON.stringify({ role, iss: 'supabase', iat: issuedAt, exp: issuedAt + TEN_YEARS }),
  );
  const signature = createHmac('sha256', secret).update(`${header}.${payload}`).digest('base64url');
  return `${header}.${payload}.${signature}`;
}

/** The two keys for an environment, or an error message when it cannot make them. */
export function roleKeys(env) {
  if (env.APP_ENV !== 'local' && env.APP_ENV !== 'dev') {
    return { error: 'supabase:keys only runs with APP_ENV=local or dev.' };
  }
  const secret = env.JWT_SECRET ?? '';
  if (secret.length < 32) {
    return { error: 'JWT_SECRET must have at least 32 characters.' };
  }
  return {
    anon: signRoleKey('anon', secret),
    serviceRole: signRoleKey('service_role', secret),
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const keys = roleKeys(process.env);
  if ('error' in keys) {
    console.error(keys.error);
    process.exit(1);
  }
  console.log(`SUPABASE_ANON_KEY=${keys.anon}`);
  console.log(`SUPABASE_SERVICE_ROLE_KEY=${keys.serviceRole}`);
}
