import { describe, expect, it } from 'vitest';
import { INVITE_MESSAGES, inviteErrorMessage } from './invite-messages';

describe('inviteErrorMessage', () => {
  it('puts database error codes into words', () => {
    expect(inviteErrorMessage('invite_expired')).toBe(INVITE_MESSAGES.invite_expired);
    expect(inviteErrorMessage('ERROR: already_in_couple (P0001)')).toBe(INVITE_MESSAGES.already_in_couple);
  });
  it('passes anything else through', () => {
    expect(inviteErrorMessage('something else')).toBe('something else');
  });
});
