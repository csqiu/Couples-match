import { describe, expect, it } from 'vitest';
import {
  CALIBRATION_QUESTIONS,
  ENGINE_VERSION,
  TIER_A_PROBES,
  buildCandidates,
  hardClosure,
  mustRankAbove,
  nextQuestions,
  runEngine,
  tierAProbes,
  tierARuleOrders,
  type Comparison,
  type EngineInput,
} from '../src/index';
import { simulatedInput } from '../src/bench/simulate';

/** Answers that only make the calibration count (they refer to no real pair). */
const calibrated: Comparison[] = Array.from({ length: CALIBRATION_QUESTIONS }, (_, i) => ({
  id: `cal${i}`,
  left: `none${i}`,
  right: `none${i}b`,
  winner: 'left',
  seq: i,
}));

const run = (input: EngineInput, comparisons: Comparison[]) => runEngine({ ...input, comparisons });

describe('Tier A rule: tested, not assumed (DECISIONS.md #166)', () => {
  const input = simulatedInput(2);
  const pairs = buildCandidates(input);
  const byId = new Map(pairs.map((p) => [p.id, p]));

  it('starts hard and untested for both partners', () => {
    expect(ENGINE_VERSION).toBe('0.5.0');
    expect(run(input, []).graph.tierA).toEqual(['untested', 'untested']);
    expect(run({ ...input, settings: { ...input.settings, tierARule: ['off', 'strong'] } }, []).graph.tierA).toEqual([
      'off',
      'strong',
    ]);
  });

  it("a probe crosses one partner's rule, keeps the other partner's program the same, and only the rule orders it", () => {
    const { list, graph } = run(input, calibrated);
    const probes = tierAProbes(list, calibrated);
    expect(probes.length).toBeGreaterThan(0);
    const closure = hardClosure(graph);
    for (const p of probes) {
      const [x, y] = [byId.get(p.left)!, byId.get(p.right)!];
      const other = 1 - p.partner;
      expect(x.programs[other]).toBe(y.programs[other]);
      expect(x.tier[p.partner]).toBe('A');
      expect(y.tier[p.partner]).not.toBe('A');
      expect(tierARuleOrders(x, y, p.partner, input.settings)).toBe(true);
      expect(mustRankAbove(closure, graph.index.get(x.id)!, graph.index.get(y.id)!)).toBe(true);
      // The Tier A pair is farther apart, so common sense alone would not put it higher.
      expect(x.distanceMi ?? Infinity).toBeGreaterThan(y.distanceMi ?? Infinity);
    }
  });

  it('probes come after the calibration questions, not before', () => {
    const before = run(input, []);
    expect(nextQuestions(before.list, before.posterior, 5, { comparisons: [] }).every((q) => q.kind !== 'probe')).toBe(
      true,
    );
    const after = run(input, calibrated);
    const [q] = nextQuestions(after.list, after.posterior, 1, { comparisons: calibrated });
    expect(q.kind).toBe('probe');
    expect(q.easy).toBe(true);
    expect([0, 1]).toContain(q.probePartner);
    expect(nextQuestions(after.list, after.posterior, 1, { comparisons: calibrated, tierAProbes: false })[0].kind).toBe(
      'active',
    );
  });

  it('answers with the rule confirm it: after two per partner, no more probes', () => {
    const comparisons = [...calibrated];
    for (let i = 0; i < 10; i++) {
      const r = run(input, comparisons);
      const [q] = nextQuestions(r.list, r.posterior, 1, { comparisons });
      if (q.kind !== 'probe') break;
      // `left` is the Tier A pair: the rule's side.
      comparisons.push({ id: `p${i}`, left: q.left, right: q.right, winner: 'left', seq: 100 + i });
    }
    const probesAnswered = comparisons.length - calibrated.length;
    expect(probesAnswered).toBe(2 * TIER_A_PROBES);
    const r = run(input, comparisons);
    expect(r.graph.tierA).toEqual(['confirmed', 'confirmed']);
    expect(r.conflicts).toHaveLength(0);
  });

  it('one answer against the rule turns it off for that partner only, without a conflict', () => {
    const start = run(input, calibrated);
    const [q] = nextQuestions(start.list, start.posterior, 1, { comparisons: calibrated });
    const k = q.probePartner!;
    const against: Comparison = { id: 'against', left: q.left, right: q.right, winner: 'right', seq: 200 };
    const r = run(input, [...calibrated, against]);
    expect(r.graph.tierA[k]).toBe('dropped');
    expect(r.graph.tierA[1 - k]).toBe('untested');
    expect(r.conflicts).toHaveLength(0);
    // The answer holds in the list, and the rule no longer orders other pairs for that partner.
    expect(r.list.position.get(q.right)!).toBeLessThan(r.list.position.get(q.left)!);
    const reasons = [...r.graph.reasons.values()].flat();
    expect(reasons.some((x) => x.kind === 'tier_a' && x.partner === k)).toBe(false);
    expect(reasons.some((x) => x.kind === 'tier_a' && x.partner === 1 - k)).toBe(true);
    // No more probes for that partner.
    expect(tierAProbes(r.list, [...calibrated, against]).every((p) => p.partner !== k)).toBe(true);
  });

  it('undoing that answer brings the rule back; an answer set aside in Conflicts does not count', () => {
    const start = run(input, calibrated);
    const [q] = nextQuestions(start.list, start.posterior, 1, { comparisons: calibrated });
    const k = q.probePartner!;
    expect(run(input, calibrated).graph.tierA[k]).toBe('untested');
    const against: Comparison = { id: 'against', left: q.left, right: q.right, winner: 'right', seq: 200 };
    const setAside = runEngine({
      ...input,
      comparisons: [...calibrated, against],
      exceptions: [{ higher: q.right, lower: q.left }],
    });
    expect(setAside.graph.tierA[k]).toBe('untested');
  });

  it('Too Close to Call counts as a test, not as an answer against', () => {
    const start = run(input, calibrated);
    const [q] = nextQuestions(start.list, start.posterior, 1, { comparisons: calibrated });
    const tie: Comparison = { id: 'tie', left: q.left, right: q.right, winner: 'tie', seq: 200 };
    expect(run(input, [...calibrated, tie]).graph.tierA[q.probePartner!]).toBe('untested');
    const r = run(input, [...calibrated, tie]);
    const next = tierAProbes(r.list, [...calibrated, tie]).find((p) => p.partner === q.probePartner);
    expect(next && (next.left !== q.left || next.right !== q.right)).toBeTruthy();
  });
});
