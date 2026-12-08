/**
 * "Private tiers" (DECISIONS #42, #168): which partner's tiers must not be shown to me.
 * Partner A is slot 0 and partner B is slot 1, so it is always the other one's slot.
 * Someone with no place in the couple has no partner to hide from.
 */
export function hiddenTierSlot(privateTiers: boolean, role: 'a' | 'b' | null): 0 | 1 | null {
  if (!privateTiers || !role) return null;
  return role === 'a' ? 1 : 0;
}
