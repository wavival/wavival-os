import { describe, expect, it } from 'vitest';
import {
  authStep,
  CODE_PATH,
  ENROLL_PATH,
  HOME_PATH,
  routeAccess,
  SIGN_IN_PATH,
  type AuthStep,
} from '@/lib/auth/access';

const owner = { app_metadata: { role: 'owner' } };

describe('authStep', () => {
  it('is signed out without a user', () => {
    expect(authStep({ user: null, currentLevel: null, nextLevel: null })).toBe('signed-out');
  });

  it('treats any account but the owner as signed out', () => {
    const user = { app_metadata: { role: 'helper' } };
    expect(authStep({ user, currentLevel: 'aal2', nextLevel: 'aal2' })).toBe('signed-out');
  });

  it('asks to enrol the app when the owner has none', () => {
    expect(authStep({ user: owner, currentLevel: 'aal1', nextLevel: 'aal1' })).toBe(
      'needs-enrollment',
    );
  });

  it('asks for the code when the app is enrolled', () => {
    expect(authStep({ user: owner, currentLevel: 'aal1', nextLevel: 'aal2' })).toBe('needs-code');
  });

  it('is verified after the code', () => {
    expect(authStep({ user: owner, currentLevel: 'aal2', nextLevel: 'aal2' })).toBe('verified');
  });
});

describe('routeAccess', () => {
  const cases: [AuthStep, string, string | null][] = [
    ['signed-out', '/', SIGN_IN_PATH],
    ['signed-out', SIGN_IN_PATH, null],
    ['signed-out', CODE_PATH, SIGN_IN_PATH],
    ['signed-out', ENROLL_PATH, SIGN_IN_PATH],
    ['needs-enrollment', '/', ENROLL_PATH],
    ['needs-enrollment', SIGN_IN_PATH, ENROLL_PATH],
    ['needs-enrollment', ENROLL_PATH, null],
    ['needs-enrollment', CODE_PATH, ENROLL_PATH],
    ['needs-code', '/prospectos', CODE_PATH],
    ['needs-code', ENROLL_PATH, CODE_PATH],
    ['needs-code', CODE_PATH, null],
    ['verified', '/', null],
    ['verified', '/prospectos', null],
    ['verified', SIGN_IN_PATH, HOME_PATH],
    ['verified', CODE_PATH, HOME_PATH],
  ];

  it.each(cases)('%s on %s goes to %s', (step, path, to) => {
    expect(routeAccess(path, step)).toEqual(to ? { action: 'redirect', to } : { action: 'next' });
  });

  it('does not treat a path that only starts like /entrar as a sign-in page', () => {
    expect(routeAccess('/entrarx', 'verified')).toEqual({ action: 'next' });
  });

  it.each<AuthStep>(['signed-out', 'needs-code', 'verified'])(
    'lets /api through on %s: the route answers 404 itself',
    (step) => {
      expect(routeAccess('/api/openapi.json', step)).toEqual({ action: 'next' });
    },
  );
});
