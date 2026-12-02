import { describe, expect, it } from 'vitest';
import { emailRefusedMessage, resendWaitSeconds } from './sign-in-errors';

describe('resendWaitSeconds', () => {
  it('reads the wait from Supabase’s once-a-minute refusal', () => {
    expect(resendWaitSeconds('For security purposes, you can only request this after 42 seconds.')).toBe(42);
    expect(resendWaitSeconds('429: For security purposes, you can only request this after 1 second.')).toBe(1);
  });
  it('is null for other refusals', () => {
    expect(resendWaitSeconds('email rate limit exceeded')).toBeNull();
    expect(resendWaitSeconds(undefined)).toBeNull();
  });
});

describe('emailRefusedMessage', () => {
  it('says how long to wait when it knows', () => {
    expect(emailRefusedMessage('you can only request this after 42 seconds.', 'a@b.com')).toBe(
      'We just sent an email to a@b.com. You can ask for another in 42 seconds.',
    );
  });
  it('falls back to the hourly cap', () => {
    expect(emailRefusedMessage('email rate limit exceeded', 'a@b.com')).toMatch(/last hour/);
  });
});
