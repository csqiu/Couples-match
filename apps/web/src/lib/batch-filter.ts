/**
 * Batch edit on the final list: which pairs match the filter. Pure, so it's testable and
 * runs as you type. Every criterion that's filled in must hold; within "includes", any of
 * the chosen programs will do. No Match rows are never part of a batch.
 */
import { haversineMi } from '@pairwise/engine';
import type { PairView } from './pair-view';

export interface Place {
  lat: number;
  lon: number;
  label: string;
}

export interface BatchCriteria {
  /**
   * Pairs with any of these programs, per partner: [partner A's picks, partner B's picks].
   * A pair matches when its A side is one of A's picks or its B side one of B's. Both empty:
   * no program filter.
   */
  programs: [string[], string[]];
  /** Pairs more than this many miles apart. */
  moreThanMi: number | null;
  /** Pairs less than this many miles apart. */
  lessThanMi: number | null;
  /** Pairs with a program within `radiusMi` of `place` (either program, or both). */
  near: { place: Place; radiusMi: number; which: 'either' | 'both' } | null;
}

export const NO_CRITERIA: BatchCriteria = { programs: [[], []], moreThanMi: null, lessThanMi: null, near: null };

/** Why a pair isn't on the list (or that it is). */
export type BatchStatus = 'on' | 'added' | 'removed' | 'held' | 'cut';

export interface BatchItem {
  pairId: string;
  pair: PairView;
  distanceMi: number | null;
  /** Its rank on the list now, or null when it's off the list. */
  rank: number | null;
  status: BatchStatus;
}

export function hasCriteria(c: BatchCriteria): boolean {
  return (
    c.programs[0].length > 0 ||
    c.programs[1].length > 0 ||
    c.moreThanMi != null ||
    c.lessThanMi != null ||
    c.near != null
  );
}

export function matches(item: BatchItem, c: BatchCriteria): boolean {
  const [a, b] = item.pair.sides;
  if (!a || !b) return false; // No Match rows stay out of batch edits
  if ((c.programs[0].length || c.programs[1].length) && !c.programs[0].includes(a.id) && !c.programs[1].includes(b.id))
    return false;
  if (c.moreThanMi != null && !(item.distanceMi != null && item.distanceMi > c.moreThanMi)) return false;
  if (c.lessThanMi != null && !(item.distanceMi != null && item.distanceMi < c.lessThanMi)) return false;
  if (c.near) {
    const { place, radiusMi, which } = c.near;
    const close = [a, b].map(
      (s) => s.lat != null && s.lon != null && haversineMi({ lat: s.lat, lon: s.lon }, place) <= radiusMi,
    );
    if (which === 'both' ? !(close[0] && close[1]) : !(close[0] || close[1])) return false;
  }
  return true;
}
