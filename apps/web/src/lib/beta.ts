/** New accounts are capped during the beta (migrations 16–17, 19). */
export const BETA_FULL_MESSAGE =
  'We aren’t accepting new users right now. Check back in January 2027. If you already have an account, or your partner invited you, you can still sign in.';

export function isBetaFull(message: string | null | undefined): boolean {
  return !!message && /database error saving new user|beta_full/i.test(message);
}
