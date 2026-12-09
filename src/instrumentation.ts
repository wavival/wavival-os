import { readEnv } from '@/lib/env';

// Runs once when the server starts: a missing or unknown APP_ENV stops the app
// (environment standard), before any request is served.
export function register() {
  readEnv();
}
