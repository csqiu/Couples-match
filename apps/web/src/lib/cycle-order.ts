/**
 * Resolving a circle by dragging its pairs into order: which of the circle's links that
 * order goes against (to be set aside) and which it keeps. Pure.
 */
export interface CycleLink {
  from: string;
  to: string;
}

/** The circle's pairs, each once, in the order the links visit them. */
export function cyclePairs(links: CycleLink[]): string[] {
  const seen = new Set<string>();
  for (const l of links) for (const id of [l.from, l.to]) seen.add(id);
  return [...seen];
}

export function planCycle<L extends CycleLink>(links: L[], order: string[]): { drop: L[]; keep: L[] } {
  const pos = new Map(order.map((id, i) => [id, i]));
  const drop: L[] = [];
  const keep: L[] = [];
  for (const l of links) ((pos.get(l.from) ?? 0) < (pos.get(l.to) ?? 0) ? keep : drop).push(l);
  return { drop, keep };
}
