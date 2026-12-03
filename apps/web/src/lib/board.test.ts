import { describe, expect, it } from 'vitest';
import { flatten, group, moveTo, nudge, sameOrder, tierNotes } from './board';
import { currentMatchYear } from './match-year';

const items = [
  { programId: 'a1', tier: 'A' as const },
  { programId: 'b1', tier: 'B' as const },
  { programId: 'b2', tier: 'B' as const },
  { programId: 'c1', tier: 'C' as const },
];

describe('board', () => {
  it('groups by tier and flattens back in rank order', () => {
    const b = group(items);
    expect(b.B.map((i) => i.programId)).toEqual(['b1', 'b2']);
    expect(flatten(b).map((i) => i.programId)).toEqual(['a1', 'b1', 'b2', 'c1']);
  });

  it('moves across tiers, updating the tier', () => {
    const b = moveTo(group(items), 'c1', 'A', 0);
    expect(flatten(b).map((i) => `${i.tier}:${i.programId}`)).toEqual(['A:c1', 'A:a1', 'B:b1', 'B:b2']);
  });

  it('nudges within a tier and across tier edges', () => {
    let b = group(items);
    b = nudge(b, 'b2', -1);
    expect(b.B.map((i) => i.programId)).toEqual(['b2', 'b1']);
    b = nudge(b, 'b2', -1); // top of B → bottom of A
    expect(b.A.map((i) => i.programId)).toEqual(['a1', 'b2']);
    b = nudge(b, 'a1', -1); // already first: no change
    expect(flatten(b)[0].programId).toBe('a1');
    b = nudge(b, 'b1', 1); // bottom of B → top of C
    expect(b.C.map((i) => i.programId)).toEqual(['b1', 'c1']);
  });

  it('detects unchanged order', () => {
    expect(sameOrder(group(items), group(items))).toBe(true);
    expect(sameOrder(group(items), nudge(group(items), 'b2', -1))).toBe(false);
  });
});

describe('match year', () => {
  it('rolls over after the March match', () => {
    expect(currentMatchYear(new Date(2026, 10, 20))).toBe(2027);
    expect(currentMatchYear(new Date(2027, 1, 1))).toBe(2027);
    expect(currentMatchYear(new Date(2027, 3, 1))).toBe(2028);
  });
});

describe('tierNotes', () => {
  it('says nothing about a typical list', () => {
    expect(tierNotes({ A: 2, B: 10, C: 3 })).toEqual({});
    expect(tierNotes({ A: 0, B: 3, C: 0 })).toEqual({});
    expect(tierNotes({ A: 3, B: 0, C: 0 })).toEqual({}); // too short to judge
  });

  it('flags a crowded Tier A', () => {
    expect(tierNotes({ A: 4, B: 10, C: 2 }).A).toMatch(/^4 programs in Tier A/);
  });

  it('flags an empty Tier B', () => {
    expect(tierNotes({ A: 2, B: 0, C: 2 }).B).toBe('Tier B is empty. Most programs belong here.');
  });

  it('flags Tier C only when it is both more than 3 and more than a third of the list', () => {
    expect(tierNotes({ A: 1, B: 6, C: 4 }).C).toMatch(/^4 programs in Tier C/);
    expect(tierNotes({ A: 1, B: 12, C: 4 }).C).toBeUndefined();
    expect(tierNotes({ A: 0, B: 1, C: 3 }).C).toBeUndefined();
  });
});
