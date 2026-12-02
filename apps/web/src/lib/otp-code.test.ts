import { describe, expect, it } from 'vitest';
import { normalizeCode } from './otp-code';

describe('normalizeCode', () => {
  it('accepts the 6-digit code as typed or pasted', () => {
    expect(normalizeCode('123456')).toBe('123456');
    expect(normalizeCode(' 123 456 ')).toBe('123456');
    expect(normalizeCode('123-456')).toBe('123456');
  });
  it('refuses anything that is not exactly 6 digits', () => {
    for (const bad of ['12345', '1234567', '12345678', 'abc123', '', null, undefined, 123456]) {
      expect(normalizeCode(bad)).toBeNull();
    }
  });
});
