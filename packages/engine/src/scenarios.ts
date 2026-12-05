/**
 * "Scenarios" (prototype, not used by the app yet).
 *
 * Each partner re-ranks their own programs assuming the other partner matched in a
 * given city ("If Sam is in Boston, how would you rank your programs?"). One scenario
 * per city where the other partner has a program, represented by their best program
 * there. Partners fill these in separately, starting from their own list.
 *
 * With the other partner's program fixed, only the ranking partner's program and the
 * distance band change, so a scenario says how much distance is worth to them against
 * their own programs. It never compares rows where one partner gains and the other
 * loses: that is left to "this or that".
 *
 * Scenarios feed the learner as soft observations (they are not hard rules in the
 * list). Only neighbouring rows of a scenario whose bands differ become observations:
 * rows at the same distance are already ordered by the partner's own list, and using
 * every pair of a ranking would count the same information many times over.
 */
import { pairId } from './candidates';
import type { Comparison, EngineInput, Pair, PairId, PartnerIndex, ProgramInfo } from './types';

export interface Scenario {
  /** The partner who ranked. */
  partner: PartnerIndex;
  /** The other partner's program this ranking assumes. */
  given: string;
  /** The ranking partner's programs, best first. Programs left out are ignored. */
  order: string[];
}

export interface ScenarioTarget {
  partner: PartnerIndex;
  /** The other partner's best-ranked program in this city. */
  given: string;
  /** City key (CBSA code, else rounded coordinates, else the program id). */
  metro: string;
  /** The ranking partner's acceptable programs in their own order: the starting point. */
  start: string[];
}

export function metroKey(p: ProgramInfo | undefined, fallback: string): string {
  if (p?.cbsaCode) return p.cbsaCode;
  if (p?.lat != null && p?.lon != null) return `${p.lat.toFixed(1)},${p.lon.toFixed(1)}`;
  return fallback;
}

/**
 * The scenarios to ask `partner`: one per city on the other partner's list, skipping
 * cities where every one of the partner's programs is the same distance band away
 * (the answer would just be their own list).
 */
export function scenarioTargets(input: EngineInput, pairs: Pair[], partner: PartnerIndex): ScenarioTarget[] {
  const other = (1 - partner) as PartnerIndex;
  const own = [...input.lists[partner]].filter((e) => e.acceptable).sort((a, b) => a.rank - b.rank).map((e) => e.programId);
  const theirs = [...input.lists[other]].filter((e) => e.acceptable).sort((a, b) => a.rank - b.rank);
  const byId = new Map(pairs.map((p) => [p.id, p]));
  const seen = new Set<string>();
  const out: ScenarioTarget[] = [];
  for (const e of theirs) {
    const metro = metroKey(input.programs[e.programId], e.programId);
    if (seen.has(metro)) continue;
    seen.add(metro);
    const bands = new Set(own.map((i) => byId.get(scenarioPairId(partner, i, e.programId))?.band));
    if (bands.size < 2) continue;
    out.push({ partner, given: e.programId, metro, start: own });
  }
  return out;
}

export function scenarioPairId(partner: PartnerIndex, own: string, given: string): PairId {
  return partner === 0 ? pairId(own, given) : pairId(given, own);
}

/** Turns scenarios into comparisons for fitModel (never for the constraint graph). */
export function scenarioComparisons(scenarios: Scenario[], pairs: Pair[]): Comparison[] {
  const byId = new Map(pairs.map((p) => [p.id, p]));
  const out: Comparison[] = [];
  for (const s of scenarios) {
    const rows = s.order.map((i) => byId.get(scenarioPairId(s.partner, i, s.given))).filter((p): p is Pair => !!p);
    for (let i = 0; i + 1 < rows.length; i++) {
      const [hi, lo] = [rows[i], rows[i + 1]];
      if (hi.band === lo.band) continue;
      out.push({
        id: `scenario:${s.partner}:${s.given}:${i}`,
        left: hi.id,
        right: lo.id,
        winner: 'left',
        // No answeredBy, and before every real answer: if the couple is later asked the
        // same question, their answer replaces this one instead of cancelling it.
        seq: out.length - 1e9,
      });
    }
  }
  return out;
}

/** Fewest programs a partner has to drag to turn `start` into `order` (length minus the longest kept run). */
export function movesNeeded(start: string[], order: string[]): number {
  const pos = new Map(start.map((id, i) => [id, i]));
  const seq = order.map((id) => pos.get(id)).filter((x): x is number => x !== undefined);
  // Longest increasing subsequence (patience sorting).
  const tails: number[] = [];
  for (const x of seq) {
    let lo = 0;
    let hi = tails.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (tails[mid] < x) lo = mid + 1;
      else hi = mid;
    }
    tails[lo] = x;
  }
  return seq.length - tails.length;
}
