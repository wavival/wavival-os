import { z } from 'zod';

/** What a sign-in form answers back: nothing yet, or one generic message. */
export type FormState = { error?: string };

export const MESSAGES = {
  credentials: 'El correo o la contraseña no son correctos.',
  code: 'El código no es válido. Escribe el código actual de tu app de autenticación.',
  unavailable: 'No pudimos completar el paso. Inténtalo de nuevo en un momento.',
} as const;

export const signInSchema = z.object({
  email: z.email().max(254),
  password: z.string().min(1).max(256),
});

/** A TOTP code: six digits; spaces the person typed are ignored. */
export const codeSchema = z
  .string()
  .transform((value) => value.replace(/\s+/g, ''))
  .pipe(z.string().regex(/^\d{6}$/));

export const enrollmentSchema = z.object({
  factorId: z.string().uuid(),
  code: codeSchema,
});
