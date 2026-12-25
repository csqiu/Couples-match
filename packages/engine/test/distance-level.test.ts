import { describe, expect, it } from 'vitest';
import {
  DISTANCE_LEVEL_PEN,
  LATENT_DIM,
  buildCandidates,
  fitModel,
  latentToParams,
  nextQuestions,
  posteriorMoments,
  priorPosterior,
  runEngine,
  T,
  type Comparison,
  type DistanceLevel,
  type EngineInput,
} from '../src/index';
import { simulatedInput } from '../src/bench/simulate';

const LEVELS: DistanceLevel[] = [1, 2, 3, 4, 5];
const start = (distanceLevel: DistanceLevel, distanceUnsure = false) => ({ distanceLevel, distanceUnsure });
const at = (input: EngineInput, distanceLevel: DistanceLevel): EngineInput => ({
  ...input,
  settings: { ...input.settings, distanceLevel },
});

describe('Starting level on distance (DECISIONS.md #177)', () => {
  it('centers the distance penalties on the level, and changes nothing else', () => {
    const zero = new Array(LATENT_DIM).fill(0);
    const base = latentToParams(zero);
    for (const level of LEVELS) {
      const p = latentToParams(zero, undefined, start(level));
      for (const band of ['commutable', 'drivable', 'apart'] as const)
        expect(p.pen[band]).toBeCloseTo(DISTANCE_LEVEL_PEN[level][band], 12);
      expect({ ...p, pen: null }).toEqual({ ...base, pen: null });
    }
  });

  it('level 2 is the engine without an answer, exactly', () => {
    const without = priorPosterior(5, 300);
    const with2 = priorPosterior(5, 300, undefined, start(2));
    expect(with2.particles).toEqual(without.particles);
    const input = simulatedInput(5);
    expect(input.settings.distanceLevel).toBe(2);
    expect(input.settings.distanceUnsure).toBe(false);
  });

  it('each level puts at least as many Together pairs near the top as the one before', () => {
    const input = simulatedInput(4);
    const nearTop = LEVELS.map((level) => {
      const { list } = runEngine(at(input, level));
      return list.rows.slice(0, 40).filter((r) => r.pair.band === 'together').length;
    });
    expect([...nearTop].sort((x, y) => x - y)).toEqual(nearTop);
    expect(nearTop[4]).toBeGreaterThan(nearTop[0]);
  });

  it('level 5 starts every Together pair above every other pair', () => {
    const input = at(simulatedInput(4), 5);
    const { list, pairs } = runEngine(input);
    const together = pairs.filter((p) => p.band === 'together');
    expect(together.length).toBeGreaterThan(5);
    expect(list.rows.slice(0, together.length).every((r) => r.pair.band === 'together')).toBe(true);
  });

  it('is a starting point, not a rule: answers move level 5 back down', () => {
    const input = at(simulatedInput(3), 5);
    const pairs = buildCandidates(input);
    const together = pairs.filter((p) => p.band === 'together');
    const apart = pairs.filter((p) => p.band === 'apart');
    const answers: Comparison[] = Array.from({ length: 25 }, (_, i) => ({
      id: `c${i}`,
      left: apart[(i * 7) % apart.length].id,
      right: together[(i * 3) % together.length].id,
      winner: 'left',
      seq: i,
    }));
    const prior = priorPosterior(input.seed, 500, undefined, start(5));
    const post = fitModel(prior, answers, { pairs, settings: input.settings, seed: 1 });
    expect(posteriorMoments(post).mean[T.penApart]).toBeLessThan(posteriorMoments(prior).mean[T.penApart] / 2);
  });

  it('partners who are far apart: the start is looser, and the first questions are all about distance', () => {
    const [sure, unsure] = [start(1), start(1, true)].map((s) =>
      posteriorMoments(priorPosterior(5, 2000, undefined, s)),
    );
    const variance = (m: typeof sure) => m.cov[T.penApart * LATENT_DIM + T.penApart];
    expect(variance(unsure)).toBeGreaterThan(variance(sure) * 2);

    const base = simulatedInput(4);
    const input = { ...base, settings: { ...base.settings, ...start(1, true) } };
    const { list, posterior, pairs } = runEngine(input);
    const band = new Map(pairs.map((p) => [p.id, p.band]));
    const asked = nextQuestions(list, posterior, 5);
    expect(asked).toHaveLength(5);
    expect(asked.every((q) => q.kind === 'calibration' && band.get(q.left) !== band.get(q.right))).toBe(true);
  });
});
