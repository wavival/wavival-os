import { z } from 'zod';

/** Where the app runs (environment standard): the only switch the code reads. */
export const APP_ENVS = ['local', 'dev', 'stg', 'prod'] as const;
export type AppEnv = (typeof APP_ENVS)[number];

const schema = z.object({
  APP_ENV: z.enum(APP_ENVS, { error: 'APP_ENV must be one of local, dev, stg or prod' }),
});

export type ServerEnv = z.infer<typeof schema>;

/** Reads and validates the server environment; throws when a variable is missing or invalid. */
export function readEnv(source: Record<string, string | undefined> = process.env): ServerEnv {
  const result = schema.safeParse(source);
  if (!result.success) {
    const problems = result.error.issues.map(
      (issue) => `${issue.path.join('.')}: ${issue.message}`,
    );
    throw new Error(`Invalid environment: ${problems.join('; ')}`);
  }
  return result.data;
}
