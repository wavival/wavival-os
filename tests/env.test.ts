import { describe, expect, it } from 'vitest';
import { readEnv } from '@/lib/env';

const base = {
  APP_ENV: 'local',
  SUPABASE_URL: 'http://gateway:8080',
  SUPABASE_ANON_KEY: 'placeholder-anon-key-for-tests',
};

describe('readEnv', () => {
  it.each(['local', 'dev', 'stg', 'prod'])('accepts APP_ENV=%s', (value) => {
    expect(readEnv({ ...base, APP_ENV: value }).APP_ENV).toBe(value);
  });

  it('refuses a missing APP_ENV', () => {
    expect(() => readEnv({ ...base, APP_ENV: undefined })).toThrow(/APP_ENV/);
  });

  it('refuses an unknown APP_ENV', () => {
    expect(() => readEnv({ ...base, APP_ENV: 'production' })).toThrow(/APP_ENV/);
  });

  it('refuses a SUPABASE_URL that is not a URL', () => {
    expect(() => readEnv({ ...base, SUPABASE_URL: 'gateway' })).toThrow(/SUPABASE_URL/);
  });

  it('refuses a missing SUPABASE_ANON_KEY', () => {
    expect(() => readEnv({ ...base, SUPABASE_ANON_KEY: undefined })).toThrow(/SUPABASE_ANON_KEY/);
  });
});
