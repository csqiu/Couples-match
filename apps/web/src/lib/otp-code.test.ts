import { describe, expect, it } from 'vitest';
import { normalizeCode } from './otp-code';

describe('normalizeCode', () => {
  it('accepts the code as typed or pasted', () => {
    expect(normalizeCode('123456')).toBe('123456');
    expect(normalizeCode(' 123 456 ')).toBe('123456');
    expect(normalizeCode('123-456')).toBe('123456');
    expect(normalizeCode('12345678')).toBe('12345678');
  });
  it('refuses anything that cannot be a code', () => {
    for (const bad of ['12345', '12345678901', 'abc123', '', null, undefined, 123456]) {
      expect(normalizeCode(bad)).toBeNull();
    }
  });
});
