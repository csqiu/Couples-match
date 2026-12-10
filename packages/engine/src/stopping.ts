/**
 * Knowing when to stop: how right the model expects the top of the list to be
 * (DECISIONS.md #173).
 */
import { hardClosure, mustRankAbove } from './closure';
import { effectiveComparisons } from './conflicts';
import { ASK_MIN_UNCERTAINTY, MOOT_CONFIDENCE, STOP_EXPECTED_TAU, STOP_ORDER_CONFIDENCE, STOP_TOP } from './defaults';
import { THETA_DIM, pairFeatures, type PairFeatures } from './features';
import { linearMoments, orderConfidence, posteriorMoments } from './posterior';
import { isMootComparison, questionKey as key } from './questions';
import type { RankedList } from './rank';
import type { Comparison, Posterior } from './types';

export interface LearningStatus {
  /**
   * How much of the order that matters the model expects to be right, over every two rows
   * in the top of the list (StoppingStats.expectedTau). Orderings that can't change where
   * the couple matches (moot) are left out; those fixed by a hard rule or an answer count
   * as right. Shown as "list confidence".
   */
  confidence: number;
  answered: number;
  /**
   * True when the list is settled enough to stop (confidence ≥ STOP_EXPECTED_TAU).
   * It never comes from the number of answers, and the couple may keep answering.
   */
  done: boolean;
}

export function learningStatus(
  list: RankedList,
  posterior: Posterior,
  comparisons: Comparison[] = [],
  /** How many rows from the top to look at. */
  stopTop = STOP_TOP,
): LearningStatus {
  const { expectedTau } = stoppingStats(list, posterior, comparisons, stopTop, stopTop);
  return {
    confidence: expectedTau,
    answered: effectiveComparisons(comparisons).counted.length,
    done: expectedTau >= STOP_EXPECTED_TAU,
  };
}

export interface StoppingStats {
  /** Pairs of rows looked at (both in the top rows, at most `window` rows apart). */
  pairs: number;
  /** Ordered by a hard rule (answers are rules in the list). */
  ruled: number;
  /** Answered, but not ordered by a rule (Too Close to Call, or set aside in Conflicts). */
  answered: number;
  /** Can't change where the couple matches. */
  moot: number;
  /** The rest: only the model orders them. */
  open: number;
  /** Open pairs the model is at least STOP_ORDER_CONFIDENCE sure of. */
  openSure: number;
  /** Open pairs that would still be asked about (uncertainty above ASK_MIN_UNCERTAINTY). */
  useful: number;
  /** Expected number of open pairs in the wrong order: Σ (1 − confidence). */
  expectedWrong: number;
  /**
   * The model's own estimate of relevant τ over these pairs: moot pairs left out, ruled
   * and answered pairs right, an open pair worth 2 × confidence − 1.
   */
  expectedTau: number;
}

/**
 * Counts over every two rows in the top `top` of the list that are at most `window` rows
 * apart. learningStatus uses the whole top (window = top); the other numbers and the
 * narrower windows are for comparing stopping rules (src/bench/stopping.ts).
 */
export function stoppingStats(
  list: RankedList,
  posterior: Posterior,
  comparisons: Comparison[],
  top: number,
  window: number,
): StoppingStats {
  const g = list.graph;
  const closure = hardClosure(g);
  const m = posteriorMoments(posterior);
  const n = Math.min(top, list.order.length);
  const diff = new Float64Array(posterior.layout?.dim ?? THETA_DIM);
  const cache = new Map<number, PairFeatures>();
  const feat = (u: number) => {
    let f = cache.get(u);
    if (!f) cache.set(u, (f = pairFeatures(g.pairs[u], g.settings, posterior.layout)));
    return f;
  };
  const conf = (u: number, v: number) => {
    const fu = feat(u);
    const fv = feat(v);
    for (let d = 0; d < diff.length; d++) diff[d] = fu.phi[d] - fv.phi[d];
    const { mean, variance } = linearMoments(m, diff, fu.bonus - fv.bonus);
    return orderConfidence(mean, variance);
  };
  const pos = (u: number) => list.position.get(g.pairs[u].id) ?? Infinity;
  const above = (c: number, x: number) =>
    mustRankAbove(closure, c, x) || (pos(c) < pos(x) && conf(c, x) >= MOOT_CONFIDENCE);
  const answeredKeys = new Set(effectiveComparisons(comparisons).counted.map((c) => key(c.left, c.right)));
  const idx = list.order.slice(0, n).map((id) => g.index.get(id)!);
  const s: StoppingStats = {
    pairs: 0,
    ruled: 0,
    answered: 0,
    moot: 0,
    open: 0,
    openSure: 0,
    useful: 0,
    expectedWrong: 0,
    expectedTau: 1,
  };
  let tauSum = 0;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n && j <= i + window; j++) {
      const u = idx[i];
      const v = idx[j];
      s.pairs++;
      if (mustRankAbove(closure, u, v)) {
        s.ruled++;
        tauSum++;
        continue;
      }
      if (answeredKeys.has(key(g.pairs[u].id, g.pairs[v].id))) {
        s.answered++;
        tauSum++;
        continue;
      }
      if (isMootComparison(g, u, v, above)) {
        s.moot++;
        continue;
      }
      const p = conf(u, v);
      s.open++;
      if (p >= STOP_ORDER_CONFIDENCE) s.openSure++;
      if (1 - Math.abs(2 * p - 1) > ASK_MIN_UNCERTAINTY) s.useful++;
      s.expectedWrong += 1 - p;
      tauSum += 2 * p - 1;
    }
  }
  const counted = s.pairs - s.moot;
  s.expectedTau = counted ? tauSum / counted : 1;
  return s;
}
