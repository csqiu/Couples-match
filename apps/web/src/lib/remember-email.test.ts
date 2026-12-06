import { describe, expect, it } from 'vitest';
import { rememberEmail, rememberedEmail } from './remember-email';

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe('remembered sign-in email', () => {
  it('round-trips an address', () => {
    const s = memory();
    expect(rememberedEmail(s)).toBeNull();
    rememberEmail('you@gmail.com', s);
    expect(rememberedEmail(s)).toBe('you@gmail.com');
  });
  it('ignores anything that is not an address', () => {
    const s = memory();
    rememberEmail('not an email', s);
    expect(rememberedEmail(s)).toBeNull();
  });
  it('survives storage that throws or is missing', () => {
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    expect(() => rememberEmail('you@gmail.com', broken)).not.toThrow();
    expect(rememberedEmail(broken)).toBeNull();
    expect(rememberedEmail(null)).toBeNull();
  });
});
