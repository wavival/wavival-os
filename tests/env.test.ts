import { describe, expect, it } from 'vitest';
import { readEnv } from '@/lib/env';

describe('readEnv', () => {
  it.each(['local', 'dev', 'stg', 'prod'])('accepts APP_ENV=%s', (value) => {
    expect(readEnv({ APP_ENV: value }).APP_ENV).toBe(value);
  });

  it('refuses a missing APP_ENV', () => {
    expect(() => readEnv({})).toThrow(/APP_ENV/);
  });

  it('refuses an unknown APP_ENV', () => {
    expect(() => readEnv({ APP_ENV: 'production' })).toThrow(/APP_ENV/);
  });
});
