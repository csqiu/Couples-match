/**
 * Reachability in the hard graph: which pairs must rank above which.
 */
import { stronglyConnected } from './conflicts';
import { isHub, type Graph } from './graph';

export interface Closure {
  words: number;
  /** reach[u] has bit v set when pair u must rank above pair v. */
  reach: Uint32Array[];
}

const closureCache = new WeakMap<Graph, Closure>();

/** Transitive closure over real pairs (edges inside unresolved cycles are ignored, as in ranking). */
export function hardClosure(g: Graph): Closure {
  const cached = closureCache.get(g);
  if (cached) return cached;
  const { compOf, comps } = stronglyConnected(g);
  const cyclic = comps.some((c) => c.length > 1);
  const ignore = (u: number, v: number) => cyclic && compOf[u] === compOf[v];

  // Topological order of all nodes (hubs included).
  const indeg = new Int32Array(g.size);
  for (let u = 0; u < g.size; u++) for (const v of g.out[u]) if (!ignore(u, v)) indeg[v]++;
  const topo: number[] = [];
  for (let u = 0; u < g.size; u++) if (indeg[u] === 0) topo.push(u);
  for (let i = 0; i < topo.length; i++) {
    for (const v of g.out[topo[i]]) if (!ignore(topo[i], v) && --indeg[v] === 0) topo.push(v);
  }

  const words = Math.ceil(g.n / 32);
  const reach = Array.from({ length: g.size }, () => new Uint32Array(words));
  for (let i = topo.length - 1; i >= 0; i--) {
    const u = topo[i];
    const ru = reach[u];
    for (const v of g.out[u]) {
      if (ignore(u, v)) continue;
      if (!isHub(g, v)) ru[v >>> 5] |= 1 << (v & 31);
      const rv = reach[v];
      for (let w = 0; w < words; w++) ru[w] |= rv[w];
    }
  }
  const c = { words, reach };
  closureCache.set(g, c);
  return c;
}

export function mustRankAbove(c: Closure, u: number, v: number): boolean {
  return (c.reach[u][v >>> 5] & (1 << (v & 31))) !== 0;
}

export function hardOrdered(c: Closure, u: number, v: number): boolean {
  return mustRankAbove(c, u, v) || mustRankAbove(c, v, u);
}
