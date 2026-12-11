/**
 * Who may open which page. Pure, so the proxy and the tests share it.
 *
 * Only the owner signs in, with a password and then a code from an
 * authenticator app (TOTP). The steps are:
 *   - signed out:                   only /entrar
 *   - password ok, no app yet:      only /entrar/autenticador (enrol the app)
 *   - password ok, app enrolled:    only /entrar/codigo (type the code)
 *   - both factors (aal2):          everything but /entrar*
 * Route handlers under /api check the session themselves and answer 404.
 */
export const SIGN_IN_PATH = '/entrar';
export const ENROLL_PATH = '/entrar/autenticador';
export const CODE_PATH = '/entrar/codigo';
export const HOME_PATH = '/';

export type AuthStep = 'signed-out' | 'needs-enrollment' | 'needs-code' | 'verified';

export type Access = { action: 'next' } | { action: 'redirect'; to: string };

const stepPath: Record<Exclude<AuthStep, 'verified'>, string> = {
  'signed-out': SIGN_IN_PATH,
  'needs-enrollment': ENROLL_PATH,
  'needs-code': CODE_PATH,
};

function isSignInPath(path: string): boolean {
  return path === SIGN_IN_PATH || path.startsWith(`${SIGN_IN_PATH}/`);
}

/** Decides whether a request for `path` goes on or is sent to another page. */
export function routeAccess(path: string, step: AuthStep): Access {
  if (path === '/api' || path.startsWith('/api/')) return { action: 'next' };
  if (step === 'verified') {
    return isSignInPath(path) ? { action: 'redirect', to: HOME_PATH } : { action: 'next' };
  }
  const allowed = stepPath[step];
  return path === allowed ? { action: 'next' } : { action: 'redirect', to: allowed };
}

export type SessionFacts = {
  /** The signed-in user, validated against Auth, or null. */
  user: { app_metadata?: Record<string, unknown> } | null;
  /** Assurance level of the session: aal1 after the password, aal2 after the code. */
  currentLevel: string | null;
  /** Highest level the user can reach: aal2 once an authenticator app is enrolled. */
  nextLevel: string | null;
};

/** True when the account is the owner's (set only by `pnpm owner:create`). */
export function isOwner(user: SessionFacts['user']): boolean {
  return user?.app_metadata?.role === 'owner';
}

/** Turns what Supabase knows about the session into the sign-in step. */
export function authStep({ user, currentLevel, nextLevel }: SessionFacts): AuthStep {
  if (!user || !isOwner(user)) return 'signed-out';
  if (currentLevel === 'aal2') return 'verified';
  return nextLevel === 'aal2' ? 'needs-code' : 'needs-enrollment';
}
