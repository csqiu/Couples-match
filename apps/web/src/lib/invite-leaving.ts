import type { CoupleRow } from '@pairwise/db';

/**
 * What accepting an invite does to the couple I'm in now (DECISIONS #152). Like joining a
 * party: you can be in one couple per match year, so joining another one ends this one.
 * Your own program list comes with you either way. Null when there's nothing to leave.
 */
export function leavingNotice(
  current: Pick<CoupleRow, 'status' | 'match_year'> | null | undefined,
  partnerName: string | null,
  inviteYear: number,
): { text: string; label: string } | null {
  if (!current || current.status === 'dissolved' || current.match_year !== inviteYear) return null;
  if (current.status === 'active') {
    return {
      text: `You’re in a couple with ${partnerName ?? 'a partner'}. Joining ends that couple for both of you. Your own program list comes with you.`,
      label: `Leave ${partnerName ?? 'Your Partner'} and Join`,
    };
  }
  return {
    text: 'Joining closes the couple you started, which is still waiting for a partner, and cancels its invite. Your own program list comes with you.',
    label: 'Accept and Join',
  };
}

/** Whom declining keeps you with: your partner while you're linked, else null (DECISIONS #154). */
export function stayWith(
  current: Pick<CoupleRow, 'status'> | null | undefined,
  partnerName: string | null,
): string | null {
  return current?.status === 'active' ? (partnerName ?? 'Your Partner') : null;
}
