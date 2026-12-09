import { createHmac } from 'node:crypto';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';

const load = (name: string) => import(/* @vite-ignore */ path.join(process.cwd(), 'scripts', name));

describe('supabase:keys', async () => {
  const { signRoleKey, roleKeys } = await load('supabase-keys.mjs');
  const secret = 'a-local-secret-with-at-least-32-chars';

  it('signs an HS256 key with the role and JWT_SECRET', () => {
    const [header, payload, signature] = signRoleKey('anon', secret, 1000).split('.');
    expect(JSON.parse(Buffer.from(payload, 'base64url').toString())).toMatchObject({
      role: 'anon',
      iss: 'supabase',
      iat: 1000,
    });
    const expected = createHmac('sha256', secret)
      .update(`${header}.${payload}`)
      .digest('base64url');
    expect(signature).toBe(expected);
  });

  it('runs only in local and dev, with a long enough secret', () => {
    expect(roleKeys({ APP_ENV: 'prod', JWT_SECRET: secret })).toHaveProperty('error');
    expect(roleKeys({ APP_ENV: 'local', JWT_SECRET: 'short' })).toHaveProperty('error');
    expect(roleKeys({ APP_ENV: 'dev', JWT_SECRET: secret })).toHaveProperty('serviceRole');
  });
});

describe('owner:create', async () => {
  const { validateOwnerInput, createOwner } = await load('create-owner.mjs');
  const valid = {
    email: 'owner@wavival.localhost',
    password: 'a-long-password',
    url: 'http://gateway:8080',
    serviceRoleKey: 'key',
  };

  it('accepts complete input', () => {
    expect(validateOwnerInput(valid)).toEqual([]);
  });

  it('refuses a short password and a missing key', () => {
    const problems = validateOwnerInput({ ...valid, password: 'short', serviceRoleKey: '' });
    expect(problems).toHaveLength(2);
  });

  it('creates a confirmed account with the owner role', async () => {
    const createUser = vi.fn(async () => ({ data: { user: { id: 'u1' } }, error: null }));
    const id = await createOwner({ auth: { admin: { createUser } } }, valid);
    expect(id).toBe('u1');
    expect(createUser).toHaveBeenCalledWith({
      email: valid.email,
      password: valid.password,
      email_confirm: true,
      app_metadata: { role: 'owner' },
    });
  });

  it('reports a refusal from Supabase', async () => {
    const createUser = async () => ({ data: null, error: { message: 'already registered' } });
    await expect(createOwner({ auth: { admin: { createUser } } }, valid)).rejects.toThrow(
      /already registered/,
    );
  });
});
