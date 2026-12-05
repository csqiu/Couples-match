import { describe, expect, it } from 'vitest';
import {
  buildCandidates,
  fitModel,
  movesNeeded,
  pairId,
  posteriorMoments,
  priorPosterior,
  scenarioComparisons,
  scenarioTargets,
  T,
  type Scenario,
} from '../src/index';
import { hiddenParams, simulateCouple, simulatedInput, simulatedScenarios } from '../src/bench/simulate';
import { emptyInput, list, METROS, program } from './helpers';

// Alex: Boston, San Francisco, Houston. Sam: Boston, Boston, San Francisco, Chicago.
function couple() {
  const [boston, , , , chicago, sf, houston] = METROS;
  const input = emptyInput({ tierARule: ['off', 'off'] });
  input.programs = {
    a1: program('a1', sf),
    a2: program('a2', houston),
    a3: program('a3', boston),
    b1: program('b1', boston),
    b2: program('b2', boston, 0.05),
    b3: program('b3', sf),
    b4: program('b4', chicago),
  };
  input.lists = [
    list([
      ['a1', 'B'],
      ['a2', 'B'],
      ['a3', 'B'],
    ]),
    list([
      ['b1', 'B'],
      ['b2', 'B'],
      ['b3', 'B'],
      ['b4', 'B'],
    ]),
  ];
  return input;
}

describe('Scenario targets', () => {
  it('asks once per city, using the other partner’s best program there', () => {
    const input = couple();
    const targets = scenarioTargets(input, buildCandidates(input), 0);
    expect(targets.map((t) => t.given)).toEqual(['b1', 'b3']);
    expect(targets[0].start).toEqual(['a1', 'a2', 'a3']);
  });

  it('skips cities where every program would be the same distance away', () => {
    const input = couple();
    // Sam has nothing near Houston, so Alex's Houston program is never asked about by Sam,
    // and Sam's Chicago program gives Alex nothing to re-rank (all Apart).
    const forAlex = scenarioTargets(input, buildCandidates(input), 0).map((t) => t.given);
    expect(forAlex).not.toContain('b4');
    const forSam = scenarioTargets(input, buildCandidates(input), 1).map((t) => t.given);
    expect(forSam).toEqual(['a1', 'a3']);
  });
});

describe('Scenario comparisons', () => {
  it('keeps only neighbouring rows at different distances', () => {
    const input = couple();
    const pairs = buildCandidates(input);
    // If Sam is in Boston, Alex moves the Boston program to the top.
    const s: Scenario = { partner: 0, given: 'b1', order: ['a3', 'a1', 'a2'] };
    const comps = scenarioComparisons([s], pairs);
    // a3–b1 (Together) over a1–b1 (Apart); a1 and a2 are both Apart, so no observation.
    expect(comps).toHaveLength(1);
    expect(comps[0]).toMatchObject({ left: pairId('a3', 'b1'), right: pairId('a1', 'b1'), winner: 'left' });
  });

  it('builds pair ids the right way round for partner 2', () => {
    const input = couple();
    const comps = scenarioComparisons([{ partner: 1, given: 'a1', order: ['b3', 'b1', 'b2', 'b4'] }], buildCandidates(input));
    expect(comps[0]).toMatchObject({ left: pairId('a1', 'b3'), right: pairId('a1', 'b1') });
  });

  it('ignores programs that are not on the list', () => {
    const input = couple();
    const comps = scenarioComparisons([{ partner: 0, given: 'b1', order: ['zz', 'a3', 'a1'] }], buildCandidates(input));
    expect(comps).toHaveLength(1);
  });

  it('teaches the model that distance matters more when partners keep choosing to be together', () => {
    const input = couple();
    const pairs = buildCandidates(input);
    // Alex's #3 jumps above #1 to be together, in both cities.
    const comps = scenarioComparisons(
      [
        { partner: 0, given: 'b1', order: ['a3', 'a1', 'a2'] },
        { partner: 1, given: 'a3', order: ['b1', 'b2', 'b3', 'b4'] },
        { partner: 1, given: 'a1', order: ['b3', 'b1', 'b2', 'b4'] },
      ],
      pairs,
    );
    const prior = priorPosterior(1, 500);
    const fitted = fitModel(prior, comps, { pairs, settings: input.settings, seed: 1 });
    expect(posteriorMoments(fitted).mean[T.penApart]).toBeGreaterThan(posteriorMoments(prior).mean[T.penApart]);
  });
});

describe('movesNeeded', () => {
  it('counts the fewest programs to drag', () => {
    expect(movesNeeded(['a', 'b', 'c', 'd'], ['a', 'b', 'c', 'd'])).toBe(0);
    expect(movesNeeded(['a', 'b', 'c', 'd'], ['d', 'a', 'b', 'c'])).toBe(1);
    expect(movesNeeded(['a', 'b', 'c', 'd'], ['b', 'a', 'd', 'c'])).toBe(2);
  });
});

describe('Simulated scenarios', () => {
  it('keep programs at the same distance in the partner’s own order', () => {
    const input = simulatedInput(3);
    const pairs = buildCandidates(input);
    const byId = new Map(pairs.map((p) => [p.id, p]));
    const { scenarios } = simulatedScenarios(input, pairs, hiddenParams(3), { noise: 3 });
    for (const s of scenarios) {
      const rank = new Map(input.lists[s.partner].map((e) => [e.programId, e.rank]));
      const band = (i: string) => byId.get(s.partner === 0 ? pairId(i, s.given) : pairId(s.given, i))!.band;
      for (let x = 0; x < s.order.length; x++) {
        for (let y = x + 1; y < s.order.length; y++) {
          if (band(s.order[x]) === band(s.order[y])) expect(rank.get(s.order[x])!).toBeLessThan(rank.get(s.order[y])!);
        }
      }
    }
  });

  it('start the engine closer to the couple’s true list', () => {
    const input = simulatedInput(2);
    const truth = hiddenParams(2);
    const opts = { strategy: 'active' as const, questions: 0, particles: 500 };
    const without = simulateCouple(input, truth, opts);
    const withScenarios = simulateCouple(input, truth, { ...opts, scenarios: { noise: 1 } });
    expect(withScenarios.relevantBefore).toBeGreaterThan(without.relevantBefore);
  });
});
