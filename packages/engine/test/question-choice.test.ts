import { describe, expect, it } from 'vitest';
import {
  allOpenQuestions,
  buildCandidates,
  buildConstraintGraph,
  hardClosure,
  isAtOdds,
  isEasyComparison,
  mustRankAbove,
  nextQuestions,
  priorPosterior,
  questionKey,
  rankPairs,
  scorePairs,
  type Comparison,
  type EngineInput,
  type Pair,
} from '../src/index';
import { simulatedInput } from '../src/bench/simulate';

function setup(input: EngineInput) {
  const pairs = buildCandidates(input);
  const graph = buildConstraintGraph(pairs, input);
  const prior = priorPosterior(input.seed, 500);
  const list = rankPairs(graph, scorePairs(pairs, prior, input.settings), { length: 10_000 });
  return { pairs, graph, prior, list, byId: new Map(pairs.map((p) => [p.id, p])) };
}

/** A pair with just the fields the easy rules read. */
const pair = (a: string, b: string, rank: [number, number], band: Pair['band']) =>
  ({ id: `${a}|${b}`, programs: [a, b], rank, band }) as Pair;

describe('Easy comparisons (DECISIONS.md #163)', () => {
  it('sharing a program is easy, whatever the distance', () => {
    expect(isEasyComparison(pair('a1', 'b1', [1, 1], 'apart'), pair('a1', 'b2', [1, 2], 'drivable'))).toBe(true);
    expect(isEasyComparison(pair('a1', 'b1', [1, 1], 'apart'), pair('a2', 'b1', [2, 1], 'apart'))).toBe(true);
  });

  it('Together against another pair is easy only when the partners are not at odds', () => {
    const together = pair('a3', 'b5', [3, 5], 'together');
    // Both do better apart: one question, "is being together worth it?"
    const bothBetter = pair('a1', 'b2', [1, 2], 'apart');
    expect(isAtOdds(together, bothBetter)).toBe(false);
    expect(isEasyComparison(together, bothBetter)).toBe(true);
    // One gains and the other gives way: the screenshot case.
    const oneEach = pair('a5', 'b1', [5, 1], 'apart');
    expect(isAtOdds(together, oneEach)).toBe(true);
    expect(isEasyComparison(together, oneEach)).toBe(false);
  });

  it('no shared program and neither pair Together is not easy', () => {
    expect(isEasyComparison(pair('a1', 'b1', [1, 1], 'apart'), pair('a2', 'b2', [2, 2], 'drivable'))).toBe(false);
  });
});

describe('Which questions are asked', () => {
  it('asks easy comparisons while any is useful', () => {
    for (const seed of [1, 2, 3]) {
      const { list, prior } = setup(simulatedInput(seed));
      const asked = nextQuestions(list, prior, 8);
      expect(asked.length).toBe(8);
      for (const q of asked) expect(q.easy).toBe(true);
    }
  });

  it('swaps a question that puts the partners at odds for the shared-program one that settles it', () => {
    const { list, prior, graph, byId } = setup(simulatedInput(2));
    const closure = hardClosure(graph);
    const pool = new Set(allOpenQuestions(list, prior, { easy: 'only' }).map((q) => questionKey(q.left, q.right)));
    let swapped = 0;
    let outsideWindow = 0;
    for (const q of allOpenQuestions(list, prior, { easy: 'off' })) {
      const [x, y] = [byId.get(q.left)!, byId.get(q.right)!];
      if (!isAtOdds(x, y)) continue;
      // The pair from their box that gives each partner their better program.
      const s = x.rank[0] < y.rank[0] ? `${x.programs[0]}|${y.programs[1]}` : `${y.programs[0]}|${x.programs[1]}`;
      const si = graph.index.get(s);
      if (si === undefined) continue;
      const above = [x, y].map((p) => mustRankAbove(closure, si, graph.index.get(p.id)!));
      if (above[0] === above[1]) continue;
      // A rule puts it above one side: the question is asked against the other side instead.
      const other = above[0] ? y : x;
      expect(pool.has(questionKey(q.left, q.right))).toBe(false);
      if (pool.has(questionKey(s, other.id))) {
        swapped++;
        expect(isEasyComparison(byId.get(s)!, other)).toBe(true);
        if (Math.abs(list.position.get(s)! - list.position.get(other.id)!) > 20) outsideWindow++;
      }
    }
    expect(swapped).toBeGreaterThan(0);
    // The simpler question is asked even when its two pairs are more than 20 rows apart.
    expect(outsideWindow).toBeGreaterThan(0);
  });

  it('falls back to harder comparisons once no easy one is useful', () => {
    const { list, prior, byId } = setup(simulatedInput(2));
    // Mark every easy question as already answered "Too Close to Call".
    const easyOnes = allOpenQuestions(list, prior, { easy: 'only' });
    const ties: Comparison[] = easyOnes.map((q, i) => ({ id: `t${i}`, left: q.left, right: q.right, winner: 'tie' }));
    const next = nextQuestions(list, prior, 3, { comparisons: ties });
    expect(next.length).toBeGreaterThan(0);
    for (const q of next) {
      // Not asked before, and (once the tied ones are out) a harder comparison.
      expect(ties.some((t) => questionKey(t.left, t.right) === questionKey(q.left, q.right))).toBe(false);
      expect(isEasyComparison(byId.get(q.left)!, byId.get(q.right)!)).toBe(q.easy);
    }
    expect(next.some((q) => !q.easy)).toBe(true);
    // 'only' never falls back.
    for (const q of nextQuestions(list, prior, 3, { comparisons: ties, easy: 'only' })) expect(q.easy).toBe(true);
  });
});
