import { ATTESTATION_MISSING } from './attestation';

/** What invite errors from the database mean, in words for the invited partner. */
export const INVITE_MESSAGES: Record<string, string> = {
  invite_invalid: 'This invite link has already been used or was cancelled. Ask your partner to send a new one.',
  invite_expired: 'This invite has expired. Ask your partner to send a new one.',
  invite_email_mismatch: 'You’re signed in with a different email than the one invited.',
  already_in_couple: 'You’re already in a couple for this match year.',
  in_active_couple: 'You’re in a couple with a partner. Leave it first, or accept again to leave it and join.',
  resend_too_soon: 'You just sent one. You can send another in 2 minutes.',
  different_match: 'You and your partner need to be in the same NRMP match.',
  attestation_required: ATTESTATION_MISSING,
  has_account: 'You already have a Pairwise account. Sign in below, then accept.',
};

export function inviteErrorMessage(raw: string): string {
  const key = Object.keys(INVITE_MESSAGES).find((k) => raw.includes(k));
  return key ? INVITE_MESSAGES[key] : raw;
}
