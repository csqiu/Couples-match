import { describe, expect, it } from 'vitest';
import { hiddenTierSlot } from './private-tiers';

describe('hiddenTierSlot', () => {
  it('hides nothing when tiers are shared', () => {
    expect(hiddenTierSlot(false, 'a')).toBeNull();
    expect(hiddenTierSlot(false, 'b')).toBeNull();
  });
  it("hides the other partner's slot when tiers are private", () => {
    expect(hiddenTierSlot(true, 'a')).toBe(1);
    expect(hiddenTierSlot(true, 'b')).toBe(0);
  });
  it('hides nothing for someone who is not in the couple', () => {
    expect(hiddenTierSlot(true, null)).toBeNull();
  });
});
