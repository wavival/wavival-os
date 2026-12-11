// Creates the owner account of Wavival OS in Supabase Auth: confirmed email,
// password and app_metadata.role = 'owner'. Sign-up is disabled, so this is
// the only way an account exists. The authenticator app is enrolled on the
// first sign-in.
//   OWNER_EMAIL, SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY come from the env file;
//   the password is asked for without echo (or read from OWNER_PASSWORD).
//   pnpm owner:create
import { createClient } from '@supabase/supabase-js';
import { pathToFileURL } from 'node:url';

export const MIN_PASSWORD_LENGTH = 12;

/** Checks the inputs; returns the problems found, empty when they are valid. */
export function validateOwnerInput({ email, password, url, serviceRoleKey }) {
  const problems = [];
  if (!url) problems.push('SUPABASE_URL is missing.');
  if (!serviceRoleKey) problems.push('SUPABASE_SERVICE_ROLE_KEY is missing.');
  if (!email || !/^[^\s@]+@[^\s@]+$/.test(email)) problems.push('OWNER_EMAIL is not an email.');
  if (!password || password.length < MIN_PASSWORD_LENGTH) {
    problems.push(`The password needs at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  return problems;
}

/** Creates the owner with the admin API; returns the new user id. */
export async function createOwner(client, { email, password }) {
  const { data, error } = await client.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { role: 'owner' },
  });
  if (error) throw new Error(`Supabase refused the account: ${error.message}`);
  return data.user.id;
}

async function askHidden(question) {
  const { stdin, stdout } = process;
  if (!stdin.isTTY) throw new Error('No terminal to ask for the password: set OWNER_PASSWORD.');
  stdout.write(question);
  stdin.setRawMode(true);
  stdin.resume();
  stdin.setEncoding('utf8');
  return new Promise((resolve) => {
    let value = '';
    const onData = (char) => {
      if (char === '\r' || char === '\n') {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.off('data', onData);
        stdout.write('\n');
        resolve(value);
      } else if (char === '\u0003') {
        process.exit(130);
      } else if (char === '\u007f') {
        value = value.slice(0, -1);
      } else {
        value += char;
      }
    };
    stdin.on('data', onData);
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    const input = {
      email: process.env.OWNER_EMAIL,
      url: process.env.SUPABASE_URL,
      serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
      password: process.env.OWNER_PASSWORD || (await askHidden('Owner password: ')),
    };
    const problems = validateOwnerInput(input);
    if (problems.length > 0) throw new Error(problems.join(' '));
    const client = createClient(input.url, input.serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const id = await createOwner(client, input);
    console.log(
      `Owner ${input.email} created (${id}). Enroll the authenticator on the first sign-in.`,
    );
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
