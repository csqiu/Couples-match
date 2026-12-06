import { describe, expect, it } from 'vitest';
import { confirmPath, parseEmailLink } from './email-link';

const params = (q: string) => new URLSearchParams(q);

describe('parseEmailLink', () => {
  it('reads a Supabase sign-in link', () => {
    expect(parseEmailLink(params('next=%2Fapp&token_hash=pkce_7f74abc&type=email'))).toEqual({
      tokenHash: 'pkce_7f74abc',
      type: 'email',
      next: '/app',
    });
  });
  it('defaults next to /app and keeps it on this site', () => {
    expect(parseEmailLink(params('token_hash=abc&type=magiclink'))?.next).toBe('/app');
    expect(parseEmailLink(params('token_hash=abc&type=signup&next=//evil.com'))?.next).toBe('/app');
    expect(parseEmailLink(params('token_hash=abc&type=email&next=/invite/x'))?.next).toBe('/invite/x');
  });
  it('refuses anything that is not a sign-in link', () => {
    for (const q of [
      '',
      'type=email',
      'token_hash=abc',
      'token_hash=abc&type=sms',
      'token_hash=a%20b&type=email',
      'code=xyz',
    ]) {
      expect(parseEmailLink(params(q))).toBeNull();
    }
  });
});

describe('confirmPath', () => {
  it('round-trips through the confirm page', () => {
    const link = { tokenHash: 'pkce_1', type: 'email' as const, next: '/app/list?x=1' };
    const path = confirmPath(link);
    expect(path.startsWith('/auth/confirm?')).toBe(true);
    expect(parseEmailLink(new URL(path, 'https://x.invalid').searchParams)).toEqual(link);
  });
});
