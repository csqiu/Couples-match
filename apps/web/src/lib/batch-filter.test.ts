import { describe, expect, it } from 'vitest';
import { matches, NO_CRITERIA, type BatchItem } from './batch-filter';
import type { PairView, ProgramSide } from './pair-view';

const side = (id: string, lat: number | null, lon: number | null): ProgramSide => ({
  id,
  name: id,
  short: id,
  place: '',
  lat,
  lon,
  tier: 'B',
  rank: 1,
  code: '',
});
const BOSTON = { lat: 42.36, lon: -71.06, label: 'Boston, MA' };
const item = (a: ProgramSide | null, b: ProgramSide | null, distanceMi: number | null): BatchItem => ({
  pairId: `${a?.id ?? 'NM'}|${b?.id ?? 'NM'}`,
  pair: { id: 'x', sides: [a, b], distanceMi, band: 'apart', bandLabel: '' } as PairView,
  distanceMi,
  rank: 1,
  status: 'on',
});
const mgh = side('mgh', 42.36, -71.07);
const bch = side('bch', 42.34, -71.1);
const ucsf = side('ucsf', 37.76, -122.46);

describe('batch filter', () => {
  it('programs: any of the chosen, each on its own partner’s side', () => {
    const c = { ...NO_CRITERIA, programs: [[], ['ucsf', 'nope']] as [string[], string[]] };
    expect(matches(item(mgh, ucsf, 2700), c)).toBe(true);
    expect(matches(item(mgh, bch, 2), c)).toBe(false);
    // Picked under partner A, it only matches A's side.
    expect(matches(item(mgh, ucsf, 2700), { ...NO_CRITERIA, programs: [['ucsf'], []] })).toBe(false);
    // Picks for both partners: either one is enough.
    expect(matches(item(mgh, bch, 2), { ...NO_CRITERIA, programs: [['mgh'], ['ucsf']] })).toBe(true);
  });
  it('distance: more than / less than, both must hold; unknown distance never matches', () => {
    expect(matches(item(mgh, ucsf, 2700), { ...NO_CRITERIA, moreThanMi: 100 })).toBe(true);
    expect(matches(item(mgh, bch, 2), { ...NO_CRITERIA, moreThanMi: 100 })).toBe(false);
    expect(matches(item(mgh, bch, 2), { ...NO_CRITERIA, lessThanMi: 10 })).toBe(true);
    expect(matches(item(mgh, bch, 50), { ...NO_CRITERIA, moreThanMi: 10, lessThanMi: 40 })).toBe(false);
    expect(matches(item(mgh, side('x', null, null), null), { ...NO_CRITERIA, lessThanMi: 10 })).toBe(false);
  });
  it('near a place: either program or both', () => {
    const either = { ...NO_CRITERIA, near: { place: BOSTON, radiusMi: 25, which: 'either' as const } };
    const both = { ...NO_CRITERIA, near: { place: BOSTON, radiusMi: 25, which: 'both' as const } };
    expect(matches(item(mgh, ucsf, 2700), either)).toBe(true);
    expect(matches(item(mgh, ucsf, 2700), both)).toBe(false);
    expect(matches(item(mgh, bch, 2), both)).toBe(true);
  });
  it('never includes No Match rows', () => {
    expect(matches(item(mgh, null, null), NO_CRITERIA)).toBe(false);
  });
});
