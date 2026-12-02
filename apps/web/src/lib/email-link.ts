import type { EmailOtpType } from '@supabase/supabase-js';
import { safeNext } from './safe-next';

/** The email-link types Supabase can send (`type=` in the link). */
const EMAIL_OTP_TYPES: readonly EmailOtpType[] = ['email', 'magiclink', 'signup', 'invite', 'recovery', 'email_change'];

export interface EmailLink {
  tokenHash: string;
  type: EmailOtpType;
  next: string;
}

/**
 * Reads a sign-in email link (`token_hash`, `type`, `next`). Returns null when it isn't one.
 *
 * The token is used once. Opening the link must NOT use it: email security scanners
 * (Outlook Safe Links, Proofpoint and the like, common at hospitals and universities) open
 * every link before the person does, which used the token up and left the real click with
 * "That sign-in link didn't work" (DECISIONS #143). So the link only shows a page, and the
 * token is used when the person presses its button.
 */
export function parseEmailLink(params: { get(name: string): string | null | undefined }): EmailLink | null {
  const tokenHash = params.get('token_hash');
  const type = params.get('type');
  if (!tokenHash || !/^[\w-]{1,256}$/.test(tokenHash)) return null;
  if (!type || !(EMAIL_OTP_TYPES as readonly string[]).includes(type)) return null;
  return { tokenHash, type: type as EmailOtpType, next: safeNext(params.get('next')) };
}

/** Where the confirm page lives, carrying the link's details. */
export function confirmPath(link: EmailLink): string {
  return `/auth/confirm?${new URLSearchParams({ token_hash: link.tokenHash, type: link.type, next: link.next })}`;
}
