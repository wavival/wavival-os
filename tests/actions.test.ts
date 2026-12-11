import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CODE_PATH, ENROLL_PATH, HOME_PATH } from '@/lib/auth/access';
import { MESSAGES } from '@/lib/auth/forms';

vi.mock('server-only', () => ({}));

const redirect = vi.fn((to: string) => {
  throw new Error(`REDIRECT ${to}`);
});
vi.mock('next/navigation', () => ({ redirect: (to: string) => redirect(to) }));

const FACTOR = '3f2b6c4e-1d0a-4b8e-9c7f-2a5d6e8f0b1c';
const owner = { id: 'u1', app_metadata: { role: 'owner' } };

function fakeClient() {
  return {
    auth: {
      signInWithPassword: vi.fn(),
      signOut: vi.fn(),
      getUser: vi.fn(async () => ({ data: { user: owner } })),
      mfa: {
        getAuthenticatorAssuranceLevel: vi.fn(async () => ({
          data: { currentLevel: 'aal1', nextLevel: 'aal2' },
        })),
        listFactors: vi.fn(async () => ({
          data: { all: [], totp: [{ id: FACTOR }] },
          error: null,
        })),
        challengeAndVerify: vi.fn(async (): Promise<{ data: object; error: Error | null }> => ({
          data: {},
          error: null,
        })),
      },
    },
  };
}

let client = fakeClient();
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => client }));

const { signIn, verifyCode, confirmEnrollment } = await import('@/app/entrar/actions');

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

beforeEach(() => {
  client = fakeClient();
  redirect.mockClear();
});

describe('signIn', () => {
  it('refuses an invalid email without calling Auth', async () => {
    const answer = await signIn({}, form({ email: 'nope', password: 'x' }));
    expect(answer).toEqual({ error: MESSAGES.credentials });
    expect(client.auth.signInWithPassword).not.toHaveBeenCalled();
  });

  it('answers the same sentence when Auth refuses the password', async () => {
    client.auth.signInWithPassword.mockResolvedValue({ data: { user: null }, error: new Error() });
    const answer = await signIn({}, form({ email: 'a@b.co', password: 'wrong' }));
    expect(answer).toEqual({ error: MESSAGES.credentials });
  });

  it('signs out an account that is not the owner', async () => {
    client.auth.signInWithPassword.mockResolvedValue({
      data: { user: { app_metadata: {} } },
      error: null,
    });
    const answer = await signIn({}, form({ email: 'a@b.co', password: 'right' }));
    expect(answer).toEqual({ error: MESSAGES.credentials });
    expect(client.auth.signOut).toHaveBeenCalled();
  });

  it('sends the owner with an app to the code', async () => {
    client.auth.signInWithPassword.mockResolvedValue({ data: { user: owner }, error: null });
    await expect(signIn({}, form({ email: 'a@b.co', password: 'right' }))).rejects.toThrow(
      `REDIRECT ${CODE_PATH}`,
    );
  });

  it('sends the owner without an app to enrol one', async () => {
    client.auth.signInWithPassword.mockResolvedValue({ data: { user: owner }, error: null });
    client.auth.mfa.getAuthenticatorAssuranceLevel.mockResolvedValue({
      data: { currentLevel: 'aal1', nextLevel: 'aal1' },
    });
    await expect(signIn({}, form({ email: 'a@b.co', password: 'right' }))).rejects.toThrow(
      `REDIRECT ${ENROLL_PATH}`,
    );
  });
});

describe('verifyCode', () => {
  it('refuses a code that is not six digits', async () => {
    expect(await verifyCode({}, form({ code: '12ab56' }))).toEqual({ error: MESSAGES.code });
    expect(client.auth.mfa.challengeAndVerify).not.toHaveBeenCalled();
  });

  it('refuses outside the code step', async () => {
    client.auth.mfa.getAuthenticatorAssuranceLevel.mockResolvedValue({
      data: { currentLevel: 'aal2', nextLevel: 'aal2' },
    });
    expect(await verifyCode({}, form({ code: '123456' }))).toEqual({
      error: MESSAGES.unavailable,
    });
  });

  it('answers the code message when Auth refuses it', async () => {
    client.auth.mfa.challengeAndVerify.mockResolvedValue({ data: {}, error: new Error() });
    expect(await verifyCode({}, form({ code: '123 456' }))).toEqual({ error: MESSAGES.code });
  });

  it('verifies the enrolled factor and goes home', async () => {
    await expect(verifyCode({}, form({ code: '123 456' }))).rejects.toThrow(
      `REDIRECT ${HOME_PATH}`,
    );
    expect(client.auth.mfa.challengeAndVerify).toHaveBeenCalledWith({
      factorId: FACTOR,
      code: '123456',
    });
  });
});

describe('confirmEnrollment', () => {
  beforeEach(() => {
    client.auth.mfa.getAuthenticatorAssuranceLevel.mockResolvedValue({
      data: { currentLevel: 'aal1', nextLevel: 'aal1' },
    });
  });

  it('refuses a factor id that is not a UUID', async () => {
    expect(await confirmEnrollment({}, form({ factorId: 'x', code: '123456' }))).toEqual({
      error: MESSAGES.code,
    });
  });

  it('refuses once the app is already enrolled', async () => {
    client.auth.mfa.getAuthenticatorAssuranceLevel.mockResolvedValue({
      data: { currentLevel: 'aal1', nextLevel: 'aal2' },
    });
    expect(await confirmEnrollment({}, form({ factorId: FACTOR, code: '123456' }))).toEqual({
      error: MESSAGES.unavailable,
    });
  });

  it('verifies the new app and goes home', async () => {
    await expect(confirmEnrollment({}, form({ factorId: FACTOR, code: '123456' }))).rejects.toThrow(
      `REDIRECT ${HOME_PATH}`,
    );
  });
});
