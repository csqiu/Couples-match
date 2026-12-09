/**
 * How a drag on the final list enters the hard rules (DECISIONS.md #167).
 * - A drag between two pairs whose order can't change the match is an arrangement: it is
 *   replayed so the row sits where it was dropped, but it is not a rule and can't clash.
 * - A drag that goes against earlier drags replaces them: the couple moved this one last.
 * Anything else is a rule, as before; against an answer or a built-in rule it is a
 * conflict for the couple to resolve.
 */
import { mootWitnesses } from './equivalence';
import { addEdge, shortestPath, type Graph } from './graph';
import type { Pin } from './types';

const reaches = (g: Graph, a: number, b: number) => shortestPath(g, a, b) !== null;

/** True when a pair from the box of x and y must stay above both, so their order can't matter. */
export function mootByRules(g: Graph, x: number, y: number): boolean {
  for (const id of mootWitnesses(g.pairs[x].programs, g.pairs[y].programs)) {
    const w = g.index.get(id);
    if (w !== undefined && reaches(g, w, x) && reaches(g, w, y)) return true;
  }
  return false;
}

/**
 * The earlier drags a new "x above y" would replace: on each chain of rules that says y
 * is above x, the oldest link that exists only because of a drag. Null when a chain has
 * no such link (an answer or a built-in rule holds y above x).
 */
export function dragsInTheWay(g: Graph, x: number, y: number): Array<[number, number]> | null {
  const gone = new Set<number>();
  const out: Array<[number, number]> = [];
  for (;;) {
    const path = shortestPath(g, y, x, (a, b) => gone.has(a * g.size + b));
    if (!path) return out;
    let oldest = Infinity;
    let at = -1;
    for (let i = 0; i + 1 < path.length; i++) {
      const stage = g.dragStage.get(path[i] * g.size + path[i + 1]);
      if (stage !== undefined && stage < oldest) [oldest, at] = [stage, i];
    }
    if (at === -1) return null;
    gone.add(path[at] * g.size + path[at + 1]);
    out.push([path[at], path[at + 1]]);
  }
}

function removeDragEdge(g: Graph, a: number, b: number): void {
  const key = a * g.size + b;
  g.out[a] = g.out[a].filter((v) => v !== b);
  g.in[b] = g.in[b].filter((u) => u !== a);
  g.reasons.delete(key);
  g.dragStage.delete(key);
  for (const d of g.drags) {
    if (d.higher === a && d.lower === b && !d.off) {
      d.off = true;
      g.supersededPins.push(d.pin);
    }
  }
}

/** Adds manual drag `pin` (x above y, input.pins[pinIndex]) to the graph. */
export function addDrag(g: Graph, x: number, y: number, pin: Pin, pinIndex: number): void {
  const moved = pin.moved!;
  if (!reaches(g, x, y) && !reaches(g, y, x) && mootByRules(g, x, y)) {
    g.arranged.push({ higher: x, lower: y });
    g.drags.push({ higher: x, lower: y, moved, pin: pinIndex });
    return;
  }
  for (const [a, b] of dragsInTheWay(g, x, y) ?? []) removeDragEdge(g, a, b);
  const edge = x * g.size + y;
  const existed = g.reasons.has(edge);
  addEdge(g, x, y, {
    kind: 'pin',
    source: pin.source,
    ...(pin.id ? { pinId: pin.id } : {}),
    ...(pin.comparisonId ? { comparisonId: pin.comparisonId } : {}),
  });
  if (!existed) g.dragStage.set(edge, g.drags.length);
  g.drags.push({ higher: x, lower: y, moved, pin: pinIndex });
}
