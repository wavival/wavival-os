import 'server-only';
import { authStep, type AuthStep } from '@/lib/auth/access';
import { createClient } from '@/lib/supabase/server';

type Client = Awaited<ReturnType<typeof createClient>>;

/** Reads the sign-in step of the current request from Supabase. */
export async function currentStep(client?: Client): Promise<AuthStep> {
  const supabase = client ?? (await createClient());
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return 'signed-out';
  const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  return authStep({
    user,
    currentLevel: data?.currentLevel ?? null,
    nextLevel: data?.nextLevel ?? null,
  });
}

/** True only for the owner with both factors verified: the app's admin. */
export async function isAdmin(): Promise<boolean> {
  return (await currentStep()) === 'verified';
}
