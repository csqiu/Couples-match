import { matchOutcome, type ProgramRef } from '@pairwise/engine';
import { describe, expect, it } from 'vitest';
import { checkMove, computeFinalList, type FinalList } from './final-list';
import { couple, names } from './test-fixtures';

const opts = { names, matchType: 'main' as const };
const settings = { tierAPriority: 'partner1' };

/** Where the couple matches for every combination of programs each could get into. */
function outcomes(l: FinalList): Array<string | null> {
  const pairs = l.rows.map((r) => [r.sides[0].id, r.sides[1].id] as [ProgramRef, ProgramRef]);
  const p1 = l.programs[0].map((p) => p.id);
  const p2 = l.programs[1].map((p) => p.id);
  const out: Array<string | null> = [];
  for (let m1 = 0; m1 < 1 << p1.length; m1++) {
    for (let m2 = 0; m2 < 1 << p2.length; m2++) {
      const at = matchOutcome(pairs, {
        partners: [new Set(p1.filter((_, i) => m1 & (1 << i))), new Set(p2.filter((_, i) => m2 & (1 << i)))],
      });
      out.push(at === -1 ? null : l.rows[at].pairId);
    }
  }
  return out;
}

const dragPin = (id: string, higher: string, lower: string, moved: 'higher' | 'lower') => ({
  id,
  higher_pair: higher,
  lower_pair: lower,
  source: 'manual_drag' as const,
  comparison_id: null,
  moved_pair: moved,
});

describe('rows that can move without changing the match (DECISIONS.md #167)', () => {
  const base = couple({ settings });
  const list = computeFinalList(base, opts);
  const before = outcomes(list);

  it('some rows can, and the top row and locked rows cannot', () => {
    expect(list.rows.some((r) => r.free[0] > 0 || r.free[1] > 0)).toBe(true);
    expect(list.rows[0].free[0]).toBe(0);
    for (const r of list.rows) if (r.locked) expect(r.free).toEqual([0, 0]);
  });

  it('dragging a row to either end of its free range keeps every match, makes no rule and no conflict', () => {
    let tried = 0;
    list.rows.forEach((row, i) => {
      for (const dir of [-1, 1] as const) {
        const span = row.free[dir === -1 ? 0 : 1];
        if (!span) continue;
        tried++;
        const target = list.rows[i + dir * span].pairId;
        const [higher, lower, moved] =
          dir === -1 ? ([row.pairId, target, 'higher'] as const) : ([target, row.pairId, 'lower'] as const);
        expect(checkMove(base, higher, lower, names, moved).ok).toBe(true);
        const data = { ...base, pins: [dragPin('p1', higher, lower, moved)] };
        const after = computeFinalList(data, opts);
        expect(after.hasCycles).toBe(false);
        expect(outcomes(after)).toEqual(before);
        // It sits where it was dropped, and nothing holds it there as a rule.
        const at = (id: string) => after.rows.findIndex((r) => r.pairId === id);
        expect(at(higher)).toBe(at(lower) - 1);
        expect(after.ties.links.some((l) => l.source === 'drag')).toBe(false);
        expect(after.rows[at(lower)].why).toMatch(/You moved it here/);
      }
    });
    expect(tried).toBeGreaterThan(0);
  });

  it('a drag that goes against an earlier drag replaces it, with no conflict', () => {
    // Two neighbours ordered only by the score, and not free to swap.
    const i = list.rows.findIndex((r, k) => k > 0 && /fits your answers better/.test(r.why) && r.free[0] === 0);
    expect(i).toBeGreaterThan(0);
    const [up, down] = [list.rows[i].pairId, list.rows[i - 1].pairId];
    const first = { ...base, pins: [dragPin('p1', up, down, 'higher')] };
    expect(computeFinalList(first, opts).ties.links.some((l) => l.source === 'drag')).toBe(true);
    const back = checkMove(first, down, up, names);
    expect(back.ok && back.replaces).toBe(1);
    const both = { ...first, pins: [...first.pins, dragPin('p2', down, up, 'higher')] };
    const after = computeFinalList(both, opts);
    expect(after.hasCycles).toBe(false);
    const at = (id: string) => after.rows.findIndex((r) => r.pairId === id);
    expect(at(down)).toBeLessThan(at(up));
  });
});
