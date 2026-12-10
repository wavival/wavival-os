'use server';

import { redirect } from 'next/navigation';
import { CODE_PATH, ENROLL_PATH, HOME_PATH, isOwner, SIGN_IN_PATH } from '@/lib/auth/access';
import {
  codeSchema,
  enrollmentSchema,
  MESSAGES,
  signInSchema,
  type FormState,
} from '@/lib/auth/forms';
import { currentStep } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';

/**
 * Sign-in steps of the owner (src/lib/auth/access.ts). Every failure answers
 * one generic sentence: nothing tells whether an email has an account.
 */

/** Step 1: email and password. Sends the owner to enrol the app or to type its code. */
export async function signIn(_state: FormState, form: FormData): Promise<FormState> {
  const input = signInSchema.safeParse({
    email: form.get('email'),
    password: form.get('password'),
  });
  if (!input.success) return { error: MESSAGES.credentials };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(input.data);
  if (error || !isOwner(data.user)) {
    if (!error) await supabase.auth.signOut();
    return { error: MESSAGES.credentials };
  }

  const levels = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  redirect(levels.data?.nextLevel === 'aal2' ? CODE_PATH : ENROLL_PATH);
}

/** Step 2a, first sign-in: the first code of the new app verifies it and the session. */
export async function confirmEnrollment(_state: FormState, form: FormData): Promise<FormState> {
  const input = enrollmentSchema.safeParse({
    factorId: form.get('factorId'),
    code: form.get('code'),
  });
  if (!input.success) return { error: MESSAGES.code };

  const supabase = await createClient();
  if ((await currentStep(supabase)) !== 'needs-enrollment') return { error: MESSAGES.unavailable };
  const { error } = await supabase.auth.mfa.challengeAndVerify(input.data);
  if (error) return { error: MESSAGES.code };
  redirect(HOME_PATH);
}

/** Step 2b, every later sign-in: the current code of the enrolled app. */
export async function verifyCode(_state: FormState, form: FormData): Promise<FormState> {
  const code = codeSchema.safeParse(form.get('code'));
  if (!code.success) return { error: MESSAGES.code };

  const supabase = await createClient();
  if ((await currentStep(supabase)) !== 'needs-code') return { error: MESSAGES.unavailable };
  const factors = await supabase.auth.mfa.listFactors();
  const factor = factors.data?.totp[0];
  if (!factor) return { error: MESSAGES.unavailable };

  const { error } = await supabase.auth.mfa.challengeAndVerify({
    factorId: factor.id,
    code: code.data,
  });
  if (error) return { error: MESSAGES.code };
  redirect(HOME_PATH);
}

/** Ends the session on this device and goes back to the sign-in page. */
export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: 'local' });
  redirect(SIGN_IN_PATH);
}
