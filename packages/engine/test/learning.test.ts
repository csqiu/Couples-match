import { describe, expect, it } from 'vitest';
import {
  CALIBRATION_QUESTIONS,
  DEFAULT_PARAMS,
  LATENT_DIM,
  buildCandidates,
  buildConstraintGraph,
  certainAnswerPin,
  findConflicts,
  fitModel,
  hardClosure,
  hardOrdered,
  QUESTION_WINDOW,
  STOP_EXPECTED_TAU,
  STOP_TOP,
  allOpenQuestions,
  latentToParams,
  learningStatus,
  nextQuestions,
  posteriorMoments,
  priorPosterior,
  rankPairs,
  runEngine,
  scorePairs,
  stoppingStats,
  T,
  type Comparison,
  type EngineInput,
} from '../src/index';
import { hiddenParams, simulateCouple, simulatedInput } from '../src/bench/simulate';

const PARTICLES_FOR_UNIT_TESTS = 500;

function setup(input: EngineInput, particles = PARTICLES_FOR_UNIT_TESTS) {
  const pairs = buildCandidates(input);
  const graph = buildConstraintGraph(pairs, input);
  const prior = priorPosterior(input.seed, particles);
  return { pairs, graph, prior };
}

describe('Prior', () => {
  it('z = 0 maps exactly to the defaults', () => {
    const p = latentToParams(new Array(LATENT_DIM).fill(0));
    for (const k of [0, 1] as const) {
      for (const t of ['A', 'B', 'C'] as const) expect(p.base[k][t]).toBeCloseTo(DEFAULT_PARAMS.base[k][t], 12);
      expect(p.s[k]).toBeCloseTo(DEFAULT_PARAMS.s[k], 12);
    }
    expect(p.pen.commutable).toBeCloseTo(0.1, 12);
    expect(p.pen.drivable).toBeCloseTo(0.3, 12);
    expect(p.pen.apart).toBeCloseTo(0.6, 12);
    expect(p.vNM).toBeCloseTo(-0.8, 12);
  });

  it('every particle respects tier order, monotone distance penalties and No Match below Tier C', () => {
    const prior = priorPosterior(7, 2000);
    expect(prior.particles).toHaveLength(2000);
    for (const p of prior.particles) {
      for (const k of [0, 1] as const) {
        const b = p.base[k];
        expect(p.s[k]).toBeGreaterThan(0);
        expect(b.A).toBeGreaterThan(b.B + p.s[k]); // worst A beats best B
        expect(b.B).toBeGreaterThan(b.C + p.s[k]);
        expect(p.vNM).toBeLessThan(b.C);
      }
      expect(p.pen.commutable).toBeGreaterThan(0);
      expect(p.pen.drivable).toBeGreaterThanOrEqual(p.pen.commutable);
      expect(p.pen.apart).toBeGreaterThanOrEqual(p.pen.drivable);
    }
  });
});

describe('Fitting', () => {
  const input = simulatedInput(3);
  const { pairs, graph, prior } = setup(input);
  const together = pairs.filter((p) => p.band === 'together');
  const apart = pairs.filter((p) => p.band === 'apart');

  /** A couple who always prefers being together over being apart. */
  function distanceAverseAnswers(n: number): Comparison[] {
    const out: Comparison[] = [];
    for (let i = 0; i < n; i++) {
      const left = apart[(i * 7) % apart.length].id;
      const right = together[(i * 3) % together.length].id;
      out.push({ id: `c${i}`, left, right, winner: 'right', seq: i });
    }
    return out;
  }

  it('answers move the posterior: preferring "together" raises the Apart penalty', () => {
    const before = posteriorMoments(prior).mean[T.penApart];
    const post = fitModel(prior, distanceAverseAnswers(20), { pairs, settings: input.settings, seed: 1 });
    const after = posteriorMoments(post).mean[T.penApart];
    expect(after).toBeGreaterThan(before * 1.5);
    // Uncertainty is available "for free" and shrinks (relative to the estimate: the penalty is log-normal).
    const cv = (p: typeof prior) => {
      const m = posteriorMoments(p);
      return Math.sqrt(m.cov[T.penApart * 12 + T.penApart]) / m.mean[T.penApart];
    };
    expect(cv(post)).toBeLessThan(cv(prior));
  });

  it('is deterministic given the seed, and keeps particles diverse after resampling', () => {
    const answers = distanceAverseAnswers(25);
    const stats: Record<string, number> = {};
    const a = fitModel(prior, answers, { pairs, settings: input.settings, seed: 9 }, stats);
    const b = fitModel(prior, answers, { pairs, settings: input.settings, seed: 9 });
    expect(b).toEqual(a);
    expect(stats.resamples).toBeGreaterThan(0);
    expect(stats.acceptance).toBeGreaterThan(0.05);
    const distinct = new Set(a.particles.map((p) => p.pen.apart.toFixed(10))).size;
    expect(distinct).toBeGreaterThan(PARTICLES_FOR_UNIT_TESTS / 4);
  });

  it('ignores disagreements and comparisons about pairs that no longer exist', () => {
    const [x, y] = [together[0].id, apart[0].id];
    const comparisons: Comparison[] = [
      { id: 'a', left: x, right: y, winner: 'left', answeredBy: 'u1' },
      { id: 'b', left: x, right: y, winner: 'right', answeredBy: 'u2' },
      { id: 'c', left: 'gone|gone2', right: y, winner: 'left' },
    ];
    expect(fitModel(prior, comparisons, { pairs, settings: input.settings })).toBe(prior);
  });

  it('flags an answer the fitted model now strongly disagrees with', () => {
    const answers = distanceAverseAnswers(30);
    // The odd one out: an Apart pair that is worse for both partners than a Together pair, chosen anyway.
    const near = together.reduce((a, b) => (a.rank[0] + a.rank[1] <= b.rank[0] + b.rank[1] ? a : b));
    const far = apart
      .filter((p) => p.rank[0] >= near.rank[0] && p.rank[1] >= near.rank[1])
      .reduce((a, b) => (a.rank[0] + a.rank[1] >= b.rank[0] + b.rank[1] ? a : b));
    const odd = { id: 'odd', left: far.id, right: near.id, winner: 'left' as const, seq: 99 };
    const all = [...answers, odd];
    const post = fitModel(prior, all, { pairs, settings: input.settings, seed: 2 });
    const flagged = findConflicts(graph, post, all)
      .filter((c) => c.kind === 'surprising_answer')
      .map((c) => c.id);
    expect(flagged).toContain('surprise:odd');
    expect(flagged.length).toBeLessThan(answers.length / 4); // consistent answers mostly aren't flagged

    // Once the couple confirms it ("Still true? Yes" locks it), it isn't flagged again.
    const confirmed = [...answers, { ...odd, locked: true }];
    const again = findConflicts(graph, post, confirmed).map((c) => c.id);
    expect(again).not.toContain('surprise:odd');

    // Nor once they set it aside while sorting out a circle: it has had its second look.
    const setAside = findConflicts(graph, post, all, [{ higher: far.id, lower: near.id }]).map((c) => c.id);
    expect(setAside).not.toContain('surprise:odd');
    // An exception the other way round is a different link, and changes nothing.
    const other = findConflicts(graph, post, all, [{ higher: near.id, lower: far.id }]).map((c) => c.id);
    expect(other).toContain('surprise:odd');
  });
});

describe('Question selection', () => {
  const input = simulatedInput(5);
  const { pairs, graph, prior } = setup(input);
  const list = rankPairs(graph, scorePairs(pairs, prior, input.settings), { length: 10_000 });

  it('opens with calibration questions, most of which trade distance against quality', () => {
    const qs = nextQuestions(list, prior, CALIBRATION_QUESTIONS);
    expect(qs.length).toBeGreaterThanOrEqual(4);
    expect(qs.length).toBeLessThanOrEqual(6);
    expect(qs.every((q) => q.kind === 'calibration')).toBe(true);
    expect(qs.filter((q) => q.tradeoff).length).toBeGreaterThanOrEqual(3);
  });

  it('apart from Tier A probes, never asks about pairs the hard rules already order, or questions already answered', () => {
    const closure = hardClosure(graph);
    const asked: Comparison[] = [];
    for (let i = 0; i < 12; i++) {
      const [q] = nextQuestions(list, prior, 1, { comparisons: asked, tierAProbes: false });
      expect(hardOrdered(closure, graph.index.get(q.left)!, graph.index.get(q.right)!)).toBe(false);
      expect(
        asked.some((c) => (c.left === q.left && c.right === q.right) || (c.left === q.right && c.right === q.left)),
      ).toBe(false);
      expect(Math.abs(list.position.get(q.left)! - list.position.get(q.right)!)).toBeLessThanOrEqual(40);
      asked.push({ id: `c${i}`, left: q.left, right: q.right, winner: 'left', seq: i });
    }
    const [after] = nextQuestions(list, prior, 1, { comparisons: asked, tierAProbes: false });
    expect(after.kind).toBe('active');
  });

  it('ranks questions by uncertainty × impact (with boosts for trade-offs and tier clashes)', () => {
    const asked = Array.from({ length: CALIBRATION_QUESTIONS }, (_, i) => ({
      id: `x${i}`,
      left: `none${i}`,
      right: `none${i}b`,
      winner: 'left' as const,
    }));
    const qs = nextQuestions(list, prior, 10, { comparisons: asked, tierAProbes: false });
    for (let i = 1; i < qs.length; i++) expect(qs[i - 1].value).toBeGreaterThanOrEqual(qs[i].value);
    for (const q of qs)
      expect(q.value).toBeCloseTo(q.uncertainty * q.impact * (q.tradeoff ? 1.5 : 1) * (q.clash ? 1.5 : 1), 10);
  });

  it('"I\'m certain" turns an answer into a pin', () => {
    expect(certainAnswerPin({ id: 'c7', left: 'a|b', right: 'c|d', winner: 'right' })).toEqual({
      higher: 'c|d',
      lower: 'a|b',
      source: 'comparison',
      comparisonId: 'c7',
    });
    expect(certainAnswerPin({ id: 'c8', left: 'a|b', right: 'c|d', winner: 'tie' })).toBeNull();
  });
});

describe('Stopping', () => {
  it('"done" comes from list confidence, never from the number of answers', () => {
    const input = simulatedInput(8);
    const { pairs, graph, prior } = setup(input);
    const list = rankPairs(graph, scorePairs(pairs, prior, input.settings));
    const status = learningStatus(list, prior, []);
    expect(status.confidence).toBeGreaterThanOrEqual(0);
    expect(status.confidence).toBeLessThan(STOP_EXPECTED_TAU);
    expect(status.done).toBe(false);
    // 200 answers about pairs that aren't on the list teach nothing: still not done.
    const many = Array.from({ length: 200 }, (_, i) => ({
      id: `c${i}`,
      left: `l${i}`,
      right: `r${i}`,
      winner: 'left' as const,
    }));
    const after = learningStatus(list, prior, many);
    expect(after.answered).toBe(200);
    expect(after.confidence).toBe(status.confidence);
    expect(after.done).toBe(false);
  });

  it('rows settled by an answer count as right, even a tie the model stays unsure of', () => {
    const input = simulatedInput(8);
    const { pairs, graph, prior } = setup(input);
    const list = rankPairs(graph, scorePairs(pairs, prior, input.settings));
    const before = learningStatus(list, prior, []);
    // Answer "Too Close to Call" on every two rows in the top 100 that no rule orders.
    const closure = hardClosure(graph);
    const top = list.order.slice(0, 100);
    const ties: Comparison[] = [];
    const neighbours: Comparison[] = [];
    top.forEach((left, i) => {
      for (let j = i + 1; j < top.length; j++) {
        if (hardOrdered(closure, graph.index.get(left)!, graph.index.get(top[j])!)) continue;
        const tie = { id: `t${i}-${j}`, left, right: top[j], winner: 'tie' as const };
        ties.push(tie);
        if (j === i + 1) neighbours.push(tie);
      }
    });
    expect(neighbours.length).toBeGreaterThan(0);
    // Same list and same model: only the answers differ. Near-ties can't keep "done" false.
    const some = learningStatus(list, prior, neighbours);
    expect(some.confidence).toBeGreaterThan(before.confidence);
    const after = learningStatus(list, prior, ties);
    expect(after.confidence).toBe(1);
    expect(after.done).toBe(true);
  });

  it('confidence is how right the model expects the list to be', () => {
    const input = simulatedInput(8);
    const { pairs, graph } = setup(input);
    // A model with no uncertainty, and the list it gives: every order is as expected.
    const sure = { particles: [hiddenParams(8)], weights: [1] };
    const own = rankPairs(graph, scorePairs(pairs, sure, input.settings));
    expect(learningStatus(own, sure, [])).toMatchObject({ confidence: 1, done: true });
    // The same model looking at another model's list: it expects some rows to be wrong.
    const other = rankPairs(graph, scorePairs(pairs, { particles: [hiddenParams(9)], weights: [1] }, input.settings));
    expect(other.order).not.toEqual(own.order);
    const status = learningStatus(other, sure, []);
    expect(status.confidence).toBeLessThan(1);
    expect(status.done).toBe(false);
  });

  it('looks at every two rows in the top 100, and each is ruled, answered, moot or open', () => {
    const input = simulatedInput(8);
    const { pairs, graph, prior } = setup(input);
    const list = rankPairs(graph, scorePairs(pairs, prior, input.settings));
    const n = Math.min(STOP_TOP, list.order.length);
    for (const [window, expected] of [
      [1, n - 1],
      [n, (n * (n - 1)) / 2],
    ]) {
      const s = stoppingStats(list, prior, [], STOP_TOP, window);
      expect(s.pairs).toBe(expected);
      expect(s.ruled + s.answered + s.moot + s.open).toBe(s.pairs);
      expect(s.openSure).toBeLessThanOrEqual(s.open);
      expect(s.useful).toBeLessThanOrEqual(s.open);
    }
    expect(learningStatus(list, prior, []).confidence).toBe(stoppingStats(list, prior, [], STOP_TOP, n).expectedTau);
  });

  it('a long list is not "done" before any answer, though most neighbouring rows are settled', () => {
    // The gap #165 left open: at 40 programs each, rules and moot orderings settle most
    // neighbouring rows from the start, while rows further apart are still unknown.
    const input = simulatedInput(7, 40);
    const { pairs, graph, prior } = setup(input);
    const list = rankPairs(graph, scorePairs(pairs, prior, input.settings), { length: 10_000 });
    const near = stoppingStats(list, prior, [], STOP_TOP, 1);
    expect((near.ruled + near.moot + near.openSure) / near.pairs).toBeGreaterThan(0.8);
    const status = learningStatus(list, prior, []);
    expect(status.confidence).toBeLessThan(0.95);
    expect(status.done).toBe(false);
  });

  it('with nothing left to ask, there is no question and the list is done', () => {
    // One program each: the rules order all three rows.
    const input = simulatedInput(8, 1);
    const { list, posterior } = runEngine(input);
    expect(nextQuestions(list, posterior, 3, { comparisons: [] })).toEqual([]);
    expect(learningStatus(list, posterior, [])).toMatchObject({ confidence: 1, done: true });
  });

  it('offers no question once the model is near-certain of every one left', () => {
    const input = simulatedInput(8);
    const { pairs, graph } = setup(input);
    // A model with no uncertainty: one particle, with uneven numbers so no two pairs score the same.
    const params = {
      base: [
        { A: 1.41, B: 1.013, C: 0.307 },
        { A: 1.37, B: 0.979, C: 0.291 },
      ] as [(typeof DEFAULT_PARAMS.base)[0], (typeof DEFAULT_PARAMS.base)[1]],
      s: [0.2137, 0.1871] as [number, number],
      pen: { commutable: 0.1137, drivable: 0.3071, apart: 0.6113 },
      vNM: -0.8,
    };
    const sure = { particles: [params], weights: [1] };
    const list = rankPairs(graph, scorePairs(pairs, sure, input.settings));
    const answered = Array.from({ length: CALIBRATION_QUESTIONS }, (_, i) => ({
      id: `c${i}`,
      left: `l${i}`,
      right: `r${i}`,
      winner: 'left' as const,
    }));
    expect(allOpenQuestions(list, sure, { comparisons: answered }).length).toBeGreaterThan(0);
    expect(nextQuestions(list, sure, 1, { comparisons: answered, tierAProbes: false })).toEqual([]);
  });
});

describe('Question window', () => {
  it('is 20 rows, whatever the list size', () => {
    expect(QUESTION_WINDOW).toBe(20);
    for (const perPartner of [5, 15, 40]) {
      const input = simulatedInput(3, perPartner);
      const { pairs, graph, prior } = setup(input);
      const list = rankPairs(graph, scorePairs(pairs, prior, input.settings), { length: 10_000 });
      const gaps = allOpenQuestions(list, prior, { easy: 'off' }).map((q) =>
        Math.abs(list.position.get(q.left)! - list.position.get(q.right)!),
      );
      expect(Math.max(...gaps)).toBeLessThanOrEqual(20);
    }
  });
});

describe('Stopping, over time', () => {
  it('list confidence rises as simulated couples answer (on average)', () => {
    // One couple can start confident and stay flat; across couples it rises.
    const first: number[] = [];
    const last: number[] = [];
    for (const seed of [4, 5, 6, 7]) {
      const input = simulatedInput(seed);
      const truth = hiddenParams(seed);
      const { pairs, prior } = setup(input);
      const comparisons: Comparison[] = [];
      let posterior = prior;
      for (let i = 0; i <= 20; i++) {
        // As in the app, every answer so far holds in the list.
        const answered = buildConstraintGraph(pairs, { ...input, comparisons });
        const list = rankPairs(answered, scorePairs(pairs, posterior, input.settings));
        const c = learningStatus(list, posterior, comparisons).confidence;
        if (i === 0) first.push(c);
        if (i === 20) last.push(c);
        // The Tier A probes are tested on their own (tier-a.test.ts).
        const [q] = nextQuestions(list, posterior, 1, { comparisons, tierAProbes: false });
        const s = scorePairs(
          pairs.filter((p) => p.id === q.left || p.id === q.right),
          { particles: [truth], weights: [1] },
          input.settings,
        );
        comparisons.push({
          id: `c${i}`,
          left: q.left,
          right: q.right,
          winner: s.get(q.left)!.mean >= s.get(q.right)!.mean ? 'left' : 'right',
          seq: i,
        });
        posterior = fitModel(prior, comparisons, { pairs, settings: input.settings, seed: input.seed });
      }
    }
    const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    expect(mean(last)).toBeGreaterThan(mean(first));
  });
});

describe('7. Learning works (simulated couples, 40 questions, 10% noise)', () => {
  // Measured on the orderings that can change where the couple matches (kendallTauRelevant),
  // the ones that matter (DECISIONS.md #125).
  it(
    'reaches relevant Kendall τ ≥ 0.9 over the top 100, and active selection beats random',
    { timeout: 300_000 },
    () => {
      const couples = [1, 2, 3, 4, 5, 6];
      const active: number[] = [];
      const random: number[] = [];
      for (const seed of couples) {
        const input = simulatedInput(seed);
        const truth = hiddenParams(seed);
        active.push(simulateCouple(input, truth, { strategy: 'active' }).relevantAfter);
        random.push(simulateCouple(input, truth, { strategy: 'random' }).relevantAfter);
      }
      const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
      console.log(`relevant τ active ${active.map((t) => t.toFixed(3)).join(' ')} | mean ${mean(active).toFixed(3)}`);
      console.log(`relevant τ random ${random.map((t) => t.toFixed(3)).join(' ')} | mean ${mean(random).toFixed(3)}`);
      for (const t of active) expect(t).toBeGreaterThanOrEqual(0.9);
      expect(mean(active)).toBeGreaterThan(mean(random));
    },
  );
});

describe('8b. Determinism with answers', () => {
  it('same inputs, answers and seed give an identical fitted list', () => {
    const input = simulatedInput(11);
    const truth = hiddenParams(11);
    const pairs = buildCandidates(input).filter((p) => p.band !== 'no_match');
    input.comparisons = Array.from({ length: 15 }, (_, i) => {
      const [l, r] = [pairs[(i * 13) % pairs.length], pairs[(i * 29 + 5) % pairs.length]];
      const s = scorePairs([l, r], { particles: [truth], weights: [1] }, input.settings);
      return {
        id: `c${i}`,
        left: l.id,
        right: r.id,
        winner: s.get(l.id)!.mean >= s.get(r.id)!.mean ? 'left' : 'right',
        seq: i,
      } as Comparison;
    });
    const a = runEngine(input);
    const b = runEngine(JSON.parse(JSON.stringify(input)));
    expect(b.list.order).toEqual(a.list.order);
    expect(b.posterior).toEqual(a.posterior);
  });
});

describe('9. Performance (300 candidate pairs, 2,000 particles)', () => {
  it('full rebuild < 50 ms and question selection < 100 ms', () => {
    const input = simulatedInput(21, 17); // 18 × 18 − 1 = 323 candidates
    const pairs = buildCandidates(input);
    expect(pairs.length).toBeGreaterThanOrEqual(300);
    const real = pairs.filter((p) => p.band !== 'no_match');
    input.comparisons = Array.from({ length: 40 }, (_, i) => ({
      id: `c${i}`,
      left: real[(i * 37) % real.length].id,
      right: real[(i * 53 + 11) % real.length].id,
      winner: i % 3 ? 'left' : 'right',
      seq: i,
    }));

    const t0 = performance.now();
    const posterior = fitModel(priorPosterior(input.seed), input.comparisons, {
      pairs,
      settings: input.settings,
      seed: input.seed,
    });
    const fitMs = performance.now() - t0;

    const time = (fn: () => void, runs = 10) => {
      fn();
      const s = performance.now();
      for (let i = 0; i < runs; i++) fn();
      return (performance.now() - s) / runs;
    };
    let list = runEngine(input, posterior).list;
    const rebuildMs = time(() => {
      const g = buildConstraintGraph(buildCandidates(input), input);
      findConflicts(g, posterior, input.comparisons);
      list = rankPairs(g, scorePairs(g.pairs, posterior, input.settings));
    });
    const questionMs = time(() => nextQuestions(list, posterior, 3, { comparisons: input.comparisons }));
    console.log(
      `${pairs.length} pairs: rebuild ${rebuildMs.toFixed(1)} ms, questions ${questionMs.toFixed(1)} ms, fit (40 answers) ${fitMs.toFixed(0)} ms`,
    );
    expect(rebuildMs).toBeLessThan(50);
    expect(questionMs).toBeLessThan(100);
  });
});
