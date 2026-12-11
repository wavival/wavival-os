import 'server-only';
import { MESSAGES } from '@/lib/auth/forms';
import { currentStep } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';

export type Enrollment = { factorId: string; qrCode: string; secret: string };

/**
 * Starts enrolling the owner's authenticator app, for the enrolment page
 * only (not a server action, so no client can call it): drops the unverified
 * attempts of earlier visits and answers the QR code and the secret to type
 * by hand.
 */
export async function startEnrollment(): Promise<Enrollment | { error: string }> {
  const supabase = await createClient();
  if ((await currentStep(supabase)) !== 'needs-enrollment') return { error: MESSAGES.unavailable };

  const factors = await supabase.auth.mfa.listFactors();
  if (factors.error) return { error: MESSAGES.unavailable };
  for (const factor of factors.data.all) {
    if (factor.factor_type === 'totp' && factor.status === 'unverified') {
      await supabase.auth.mfa.unenroll({ factorId: factor.id });
    }
  }

  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: 'totp',
    friendlyName: 'Wavival OS',
  });
  if (error) return { error: MESSAGES.unavailable };
  return { factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret };
}
