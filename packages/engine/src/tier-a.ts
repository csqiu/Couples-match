/**
 * The Tier A rule is tested, not assumed (DECISIONS.md #166). A rule nobody questions is
 * never questioned: "this or that" doesn't ask about pairs a rule already orders. So each
 * partner's hard rule gets a few probe questions (tier-a-probes.ts), and one counted
 * answer against the rule turns it off for that partner. Everything here is read from
 * the answers, so undoing the answer brings the rule back.
 */
import { effectiveComparisons } from './answers';
import { TIER_A_PROBES } from './defaults';
import {
  NO_MATCH,
  type Comparison,
  type CoupleSettings,
  type Pair,
  type PairId,
  type PartnerIndex,
  type RuleException,
  type TierARuleMode,
} from './types';

/**
 * Where a partner's Tier A rule stands.
 * - off, strong: as set (no hard rule to test).
 * - untested: hard, with fewer than TIER_A_PROBES answers across it.
 * - confirmed: hard, and the answers across it all went with the rule.
 * - dropped: an answer went against it, so it no longer applies.
 */
export type TierARuleStatus = 'off' | 'strong' | 'untested' | 'confirmed' | 'dropped';

/**
 * True when partner k's hard Tier A rule puts x above y: x gives k Tier A with the other
 * partner matched, y doesn't give k Tier A, and the other partner's hard rule doesn't
 * point the opposite way (those clashes are left to the couple).
 */
export function tierARuleOrders(x: Pair, y: Pair, k: PartnerIndex, settings: CoupleSettings): boolean {
  const o = (1 - k) as PartnerIndex;
  const top = (p: Pair, j: PartnerIndex) => p.tier[j] === 'A' && p.programs[1 - j] !== NO_MATCH;
  if (settings.tierARule[k] !== 'hard' || !top(x, k) || y.tier[k] === 'A') return false;
  return !(settings.tierARule[o] === 'hard' && top(y, o) && x.tier[o] !== 'A');
}

/**
 * Bench knob (src/bench/tier-a.ts): how many answers against a partner's rule drop it.
 * With more than one, an earlier answer against the rule stands as an exception to it.
 */
export const tierATest = { dropAfter: 1 };

/** Counted answers across each partner's Tier A rule: how many, and how many went against it. */
export function tierAEvidence(
  pairs: Pair[],
  settings: CoupleSettings,
  comparisons: Comparison[],
  exceptions: RuleException[] = [],
): [
  { across: number; against: number; lost: Array<[PairId, PairId]> },
  { across: number; against: number; lost: Array<[PairId, PairId]> },
] {
  const byId = new Map<PairId, Pair>(pairs.map((p) => [p.id, p]));
  // An answer the couple set aside in Conflicts (its link was broken) doesn't count.
  const setAside = new Set(exceptions.map((e) => `${e.higher}>${e.lower}`));
  // lost: [Tier A pair, the pair chosen over it] for each answer against the rule.
  const out: ReturnType<typeof tierAEvidence> = [
    { across: 0, against: 0, lost: [] },
    { across: 0, against: 0, lost: [] },
  ];
  for (const c of effectiveComparisons(comparisons).counted) {
    const [l, r] = [byId.get(c.left), byId.get(c.right)];
    if (!l || !r) continue;
    for (const k of [0, 1] as const) {
      const ruleSaysLeft = tierARuleOrders(l, r, k, settings);
      if (!ruleSaysLeft && !tierARuleOrders(r, l, k, settings)) continue;
      if (c.winner === 'tie') {
        out[k].across++;
        continue;
      }
      const [won, lost] = c.winner === 'left' ? [c.left, c.right] : [c.right, c.left];
      if (setAside.has(`${won}>${lost}`)) continue;
      out[k].across++;
      if ((c.winner === 'left') !== ruleSaysLeft) {
        out[k].against++;
        out[k].lost.push([lost, won]);
      }
    }
  }
  return out;
}

export function tierARuleStatus(
  pairs: Pair[],
  settings: CoupleSettings,
  comparisons: Comparison[],
  exceptions: RuleException[] = [],
): [TierARuleStatus, TierARuleStatus] {
  const evidence = tierAEvidence(pairs, settings, comparisons, exceptions);
  const status = (k: PartnerIndex): TierARuleStatus => {
    const mode = settings.tierARule[k];
    if (mode !== 'hard') return mode;
    if (evidence[k].against >= tierATest.dropAfter) return 'dropped';
    return evidence[k].across - evidence[k].against >= TIER_A_PROBES ? 'confirmed' : 'untested';
  };
  return [status(0), status(1)];
}

/** The rule modes the graph applies: a dropped rule is off. */
export function effectiveTierARule(status: [TierARuleStatus, TierARuleStatus]): [TierARuleMode, TierARuleMode] {
  const mode = (s: TierARuleStatus): TierARuleMode =>
    s === 'off' || s === 'dropped' ? 'off' : s === 'strong' ? 'strong' : 'hard';
  return [mode(status[0]), mode(status[1])];
}
