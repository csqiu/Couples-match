/**
 * Probe questions for the Tier A rule (DECISIONS.md #166): the comparisons across a
 * partner's hard rule that the model, left to itself, doubts most.
 */
import { hardClosure, mustRankAbove } from './closure';
import { isMootComparison, questionKey } from './questions';
import type { RankedList } from './rank';
import { tierARuleOrders } from './tier-a';
import { NO_MATCH, type Band, type Comparison, type PairId, type PartnerIndex } from './types';

export interface TierAProbe {
  /** Gives `partner` a Tier A program. The rule puts it higher. */
  left: PairId;
  right: PairId;
  partner: PartnerIndex;
}

const FARTHER: Record<Band, number> = { together: 0, commutable: 1, drivable: 2, apart: 3, no_match: 4 };

/**
 * The next probe for each partner whose hard rule is still untested, the partner with a
 * probe most in doubt first. A probe keeps the other partner's program the same in both
 * pairs, so it is an easy comparison: "is your Tier A program worth being farther apart
 * than this other program of yours?" Only the rule orders the two (the Tier A pair is
 * farther apart, so common sense doesn't), and the question isn't moot or already asked.
 */
export function tierAProbes(
  list: RankedList,
  comparisons: Comparison[] = [],
  skip: Iterable<string> = [],
): TierAProbe[] {
  const g = list.graph;
  const closure = hardClosure(g);
  const asked = new Set([...comparisons.map((c) => questionKey(c.left, c.right)), ...skip]);
  const mean = (id: PairId) => list.scores.get(id)?.mean ?? 0;
  const out: Array<TierAProbe & { doubt: number }> = [];
  for (const k of [0, 1] as const) {
    if (g.tierA[k] !== 'untested') continue;
    const o = 1 - k;
    // Pairs by the other partner's program.
    const byOther = new Map<string, number[]>();
    g.pairs.forEach((p, i) => {
      if (p.programs[k] === NO_MATCH || p.programs[o] === NO_MATCH) return;
      const group = byOther.get(p.programs[o]);
      if (group) group.push(i);
      else byOther.set(p.programs[o], [i]);
    });
    let best: (TierAProbe & { doubt: number }) | null = null;
    for (const group of byOther.values()) {
      for (const u of group) {
        const x = g.pairs[u];
        if (x.tier[k] !== 'A') continue;
        for (const v of group) {
          const y = g.pairs[v];
          if (!tierARuleOrders(x, y, k, g.settings) || FARTHER[x.band] <= FARTHER[y.band]) continue;
          const doubt = mean(y.id) - mean(x.id);
          if (best && doubt <= best.doubt) continue;
          if (!mustRankAbove(closure, u, v) || asked.has(questionKey(x.id, y.id))) continue;
          if (isMootComparison(g, u, v, (c, w) => mustRankAbove(closure, c, w))) continue;
          best = { left: x.id, right: y.id, partner: k, doubt };
        }
      }
    }
    if (best) out.push(best);
  }
  return out.sort((a, b) => b.doubt - a.doubt).map(({ left, right, partner }) => ({ left, right, partner }));
}
