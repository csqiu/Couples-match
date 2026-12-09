/**
 * The order the final list is shown in (DECISIONS.md #120, #167): the engine's order,
 * tidied by a reading key using only swaps that can't change where the couple matches.
 * Also says, for each row, how far it can move without changing the match.
 */
import {
  freeSpan,
  hardClosure,
  mustRankAbove,
  tidyOrder,
  tidyRowOf,
  type Pair,
  type RankedList,
  type TidyKey,
  type TidyRow,
} from '@pairwise/engine';

export interface ShownOrder {
  /** The rows as shown. */
  pairs: Pair[];
  /** The same rows for witnessAbove, or null when the engine's own order is shown. */
  tidy: TidyRow[] | null;
  /** The couple dragged `higher` right above `lower`, and their order can't change the match. */
  arranged: (higher: string, lower: string) => boolean;
  /** Per row id: rows it can pass going up and going down without changing the match. */
  free: Map<string, [number, number]>;
}

export function shownOrder(
  list: RankedList,
  engineOrder: Pair[],
  key: TidyKey | 'engine',
  isLocked: (p: Pair) => boolean,
): ShownOrder {
  const g = list.graph;
  const closure = hardClosure(g);
  const ruled = (h: string, l: string) => mustRankAbove(closure, g.index.get(h)!, g.index.get(l)!);
  const drags = new Set(g.arranged.map((a) => `${g.pairs[a.higher].id}>${g.pairs[a.lower].id}`));
  const arranged = (h: string, l: string) => drags.has(`${h}>${l}`);
  const rows = engineOrder.map((p) => tidyRowOf(p, isLocked(p)));
  // Never swapped back: rows a rule, an answer or a drag orders.
  const tidy = key === 'engine' ? null : tidyOrder(rows, key, (h, l) => ruled(h, l) || arranged(h, l));
  const shown = tidy ?? rows;
  const byId = new Map(engineOrder.map((p) => [p.id, p]));
  return {
    pairs: shown.map((r) => byId.get(r.id)!),
    tidy,
    arranged,
    free: new Map(shown.map((r, i) => [r.id, freeSpan(shown, i, ruled)])),
  };
}
