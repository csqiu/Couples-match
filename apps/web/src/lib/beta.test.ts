import { describe, expect, it } from 'vitest';
import { mightBeBetaFull, signupRefusal } from './beta';

describe('mightBeBetaFull', () => {
  it('flags the errors Supabase Auth returns when a signup is refused', () => {
    expect(mightBeBetaFull('Database error saving new user')).toBe(true);
    expect(mightBeBetaFull('beta_full')).toBe(true);
    expect(mightBeBetaFull('Email rate limit exceeded')).toBe(false);
    expect(mightBeBetaFull(null)).toBe(false);
  });
});

describe('signupRefusal', () => {
  it('only blames the beta cap when the beta is actually full', () => {
    expect(signupRefusal('Database error saving new user', true)).toBe('full');
    expect(signupRefusal('Database error saving new user', false)).toBe('failed');
  });
  it('trusts an explicit beta_full error', () => {
    expect(signupRefusal('beta_full', false)).toBe('full');
  });
  it('ignores errors that are not signup refusals', () => {
    expect(signupRefusal('Email rate limit exceeded', true)).toBeNull();
    expect(signupRefusal(undefined, true)).toBeNull();
  });
});
