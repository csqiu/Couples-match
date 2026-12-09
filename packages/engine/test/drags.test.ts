import { describe, expect, it } from 'vitest';
import {
  freeSpan,
  hardClosure,
  mustRankAbove,
  proposeMove,
  runEngine,
  tidyRowOf,
  type EngineInput,
  type Pin,
} from '../src/index';
import { emptyInput, list, METROS, program } from './helpers';

const drag = (higher: string, lower: string, moved: 'higher' | 'lower' = 'higher'): Pin => ({
  higher,
  lower,
  source: 'manual_drag',
  moved,
});

/** Two programs each, all in one city: a1|b1 is better for both than every other pair. */
function oneCity(): EngineInput {
  const input = emptyInput({ tierARule: ['off', 'off'] });
  for (const id of ['a1', 'a2', 'b1', 'b2']) input.programs[id] = program(id, METROS[2]);
  input.lists = [
    list([
      ['a1', 'B'],
      ['a2', 'B'],
    ]),
    list([
      ['b1', 'B'],
      ['b2', 'B'],
    ]),
  ];
  return input;
}

/** a1 and b1 are far apart; a2 and b2 share a city. Apart at the top programs, or together? */
function apartOrTogether(): EngineInput {
  const input = emptyInput({ tierARule: ['off', 'off'] });
  input.programs.a1 = program('a1', METROS[0]);
  input.programs.b1 = program('b1', METROS[1]);
  input.programs.a2 = program('a2', METROS[2]);
  input.programs.b2 = program('b2', METROS[2]);
  input.lists = [
    list([
      ['a1', 'B'],
      ['a2', 'B'],
    ]),
    list([
      ['b1', 'B'],
      ['b2', 'B'],
    ]),
  ];
  return input;
}

const above = (r: ReturnType<typeof runEngine>, x: string, y: string) =>
  mustRankAbove(hardClosure(r.graph), r.graph.index.get(x)!, r.graph.index.get(y)!);
const rankOf = (r: ReturnType<typeof runEngine>, id: string) => r.list.position.get(id)!;

describe('Drags whose order cannot change the match', () => {
  it('are kept where they were dropped but are not rules', () => {
    // a1|b2 against a2|b1: a1|b1 is above both whatever happens, so their order is moot.
    for (const [hi, lo] of [
      ['a2|b1', 'a1|b2'],
      ['a1|b2', 'a2|b1'],
    ]) {
      const input = oneCity();
      input.pins = [drag(hi, lo)];
      const r = runEngine(input);
      expect(r.graph.arranged).toHaveLength(1);
      expect(above(r, hi, lo)).toBe(false);
      expect(rankOf(r, hi)).toBe(rankOf(r, lo) - 1);
      expect(r.conflicts).toHaveLength(0);
    }
  });

  it('never clash with each other: the last one shows', () => {
    const input = oneCity();
    input.pins = [drag('a2|b1', 'a1|b2'), drag('a1|b2', 'a2|b1'), drag('a2|b1', 'a1|b2')];
    const r = runEngine(input);
    expect(r.conflicts).toHaveLength(0);
    expect(rankOf(r, 'a2|b1')).toBeLessThan(rankOf(r, 'a1|b2'));
  });

  it('a drag against a built-in rule is still a rule, and a conflict', () => {
    const input = oneCity();
    input.pins = [drag('a2|b2', 'a1|b1')];
    const r = runEngine(input);
    expect(r.graph.arranged).toHaveLength(0);
    expect(r.conflicts.length).toBeGreaterThan(0);
  });
});

describe('A newer drag replaces older drags it goes against', () => {
  it('two opposite drags: the later one holds and nothing clashes', () => {
    const input = apartOrTogether();
    input.pins = [drag('a1|b1', 'a2|b2'), drag('a2|b2', 'a1|b1')];
    const r = runEngine(input);
    expect(r.graph.arranged).toHaveLength(0);
    expect(r.graph.supersededPins).toEqual([0]);
    expect(r.conflicts).toHaveLength(0);
    expect(above(r, 'a2|b2', 'a1|b1')).toBe(true);
    expect(above(r, 'a1|b1', 'a2|b2')).toBe(false);
  });

  it('taking the later drag away brings the earlier one back', () => {
    const input = apartOrTogether();
    input.pins = [drag('a1|b1', 'a2|b2')];
    const r = runEngine(input);
    expect(r.graph.supersededPins).toEqual([]);
    expect(above(r, 'a1|b1', 'a2|b2')).toBe(true);
  });

  it('proposeMove allows it and says how many drags it replaces', () => {
    const input = apartOrTogether();
    input.pins = [drag('a1|b1', 'a2|b2')];
    const { list: ranked } = runEngine(input);
    const res = proposeMove(ranked, 'a2|b2', 'a1|b1');
    expect(res.ok && res.replaces).toBe(1);
  });

  it('an answer is not replaced: the drag against it is blocked, and a conflict if saved', () => {
    const input = apartOrTogether();
    input.comparisons = [{ id: 'c1', left: 'a1|b1', right: 'a2|b2', winner: 'left', seq: 1 }];
    expect(proposeMove(runEngine(input).list, 'a2|b2', 'a1|b1').ok).toBe(false);
    input.pins = [drag('a2|b2', 'a1|b1')];
    const r = runEngine(input);
    expect(r.graph.supersededPins).toEqual([]);
    expect(r.conflicts.length).toBeGreaterThan(0);
  });
});

describe('freeSpan', () => {
  it('counts the rows a row can pass without changing the match', () => {
    const r = runEngine(oneCity());
    const byId = new Map(r.pairs.map((p) => [p.id, p]));
    const rows = r.list.order.map((id) => tidyRowOf(byId.get(id)!));
    const ordered = (h: string, l: string) => above(r, h, l);
    const at = (id: string) => rows.findIndex((x) => x.id === id);
    // The top row is better for both than everything: it can't move.
    expect(freeSpan(rows, at('a1|b1'), ordered)).toEqual([0, 0]);
    // a1|b2 and a2|b1 sit next to each other under a1|b1 and can trade places.
    const hi = Math.min(at('a1|b2'), at('a2|b1'));
    expect(freeSpan(rows, hi, ordered)[1]).toBe(1);
    expect(freeSpan(rows, hi + 1, ordered)[0]).toBe(1);
    // With no rules, nothing is known to stay above both.
    expect(freeSpan(rows, hi)).toEqual([0, 0]);
  });
});
