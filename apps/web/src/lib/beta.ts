import { BRAND } from '@/brand';

/** Shown only while a signup cap is set (migrations 16–17, 19). There is none now (DECISIONS #183). */
export const BETA_FULL_MESSAGE =
  'We aren’t accepting new users right now. Check back in January 2027. If you already have an account, or your partner invited you, you can still sign in.';

/** Shown when creating an account failed for a reason other than the beta cap. */
export const SIGNUP_FAILED_MESSAGE = `We couldn’t create your account. Try again in a few minutes. If it keeps happening, email ${BRAND.supportEmail}.`;

/**
 * Could this be the beta cap refusing a new account? Supabase Auth hides the trigger's
 * `beta_full` error behind the generic "Database error saving new user", which any failed
 * signup also returns. So a match only means "ask `beta_is_full()`" (DECISIONS #144).
 */
export function mightBeBetaFull(message: string | null | undefined): boolean {
  return !!message && /database error saving new user|beta_full/i.test(message);
}

/**
 * What a failed signup means, given whether the beta is full right now. `null`: it wasn't
 * a signup refusal at all. Only `beta_full` itself, or the generic error while the beta is
 * actually full, counts as "full"; anything else is a real failure, not the cap.
 */
export function signupRefusal(message: string | null | undefined, betaFull: boolean): 'full' | 'failed' | null {
  if (!mightBeBetaFull(message)) return null;
  if (/beta_full/i.test(message!)) return 'full';
  return betaFull ? 'full' : 'failed';
}
