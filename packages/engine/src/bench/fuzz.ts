/**
 * Invariant fuzzer: random couples, answers, pins, drags, exclusions and conflict
 * resolutions. Checks the hard guarantees hold on every list. Development tool.
 *
 *   pnpm --filter @pairwise/engine exec tsx src/bench/fuzz.ts [--runs 300]
 */
import {
  NO_MATCH,
  breakLink,
  dominates,
  effectiveTierARule,
  findCycles,
  isNoMatchPair,
  proposeMove,
  runEngine,
  violatedEdges,
  withDefaults,
  type Comparison,
  type EngineInput,
  type Pin,
  type ProgramInfo,
  type RankEntry,
  type Tier,
  type TierARuleMode,
} from '../index';
import { createRng } from '../rng';

const METROS = [
  [42.36, -71.06, '14460'],
  [40.75, -73.99, '35620'],
  [39.29, -76.61, '12580'],
  [38.9, -77.03, '47900'],
  [41.88, -87.63, '16980'],
  [37.77, -122.42, '41860'],
  [29.76, -95.37, '26420'],
  [41.82, -71.41, '39300'],
  [39.95, -75.17, '37980'],
] as const;

const args = process.argv.slice(2);
const runs = Number(args[args.indexOf('--runs') + 1] || 300);
const failures: string[] = [];
const fail = (seed: number, msg: string) => {
  failures.push(`seed ${seed}: ${msg}`);
};

function randomInput(seed: number): EngineInput {
  const rng = createRng(seed);
  const programs: Record<string, ProgramInfo> = {};
  const lists: [RankEntry[], RankEntry[]] = [[], []];
  const shared = rng.next() < 0.3; // same specialty: some programs on both lists
  for (const k of [0, 1] as const) {
    const n = rng.int(1, 14);
    for (let i = 0; i < n; i++) {
      const m = rng.pick(METROS);
      const id = shared && rng.next() < 0.4 ? `s-${i}` : `p${k}-${i}`;
      programs[id] ??= {
        id,
        name: id,
        lat: rng.next() < 0.05 ? null : m[0] + (rng.next() - 0.5) * 1.5,
        lon: m[1] + (rng.next() - 0.5) * 1.5,
        cbsaCode: rng.next() < 0.1 ? null : m[2],
      };
      if (lists[k].some((e) => e.programId === id)) continue;
      const t: Tier = rng.next() < 0.15 ? 'A' : rng.next() < 0.75 ? 'B' : 'C';
      lists[k].push({ programId: id, rank: i + 1, tier: t, acceptable: rng.next() > 0.05 });
    }
  }
  const modes: TierARuleMode[] = ['hard', 'strong', 'off'];
  return {
    programs,
    lists,
    settings: withDefaults({
      tierARule: [rng.next() < 0.7 ? 'hard' : rng.pick(modes), rng.next() < 0.7 ? 'hard' : rng.pick(modes)],
      noMatchAtBottom: rng.next() < 0.85,
      balance: rng.pick([1, 1, 0.6, 1.4, 0, 2]),
      listLength: rng.pick([300, 300, 20, 5]),
    }),
    pins: [],
    exclusions: [],
    exceptions: [],
    comparisons: [],
    seed: seed,
  };
}

function checkList(seed: number, input: EngineInput, label: string) {
  const r = runEngine(input, undefined);
  const { list, pairs } = r;
  // 1. Every candidate exactly once in `order`.
  if (list.order.length !== pairs.length || new Set(list.order).size !== pairs.length) {
    fail(
      seed,
      `${label}: order has ${list.order.length} rows (${new Set(list.order).size} unique) for ${pairs.length} pairs`,
    );
  }
  // 2. Length cap.
  if (list.rows.length > 300 || list.rows.length > input.settings.listLength) fail(seed, `${label}: too many rows`);
  // 3. No hard edge violated when there are no cycles.
  const cycles = findCycles(r.graph);
  if (!cycles.length) {
    const bad = violatedEdges(list);
    if (bad.length) fail(seed, `${label}: ${bad.length} violated edges without cycles, e.g. ${JSON.stringify(bad[0])}`);
  }
  if (cycles.length !== 0 && !list.hasCycles) fail(seed, `${label}: cycles found but hasCycles false`);
  // 4. Dominance and No Match at bottom, checked directly (no exceptions in play).
  if (!input.exceptions.length && !cycles.length) {
    const pos = list.position;
    for (const x of pairs) {
      for (const y of pairs) {
        if (x !== y && dominates(x, y) && pos.get(x.id)! > pos.get(y.id)!) {
          fail(seed, `${label}: dominance broken ${x.id} below ${y.id}`);
          return r;
        }
      }
    }
    if (input.settings.noMatchAtBottom) {
      let seenNM = false;
      for (const id of list.order) {
        const p = r.graph.pairs[r.graph.index.get(id)!];
        if (isNoMatchPair(p)) seenNM = true;
        else if (seenNM) {
          fail(seed, `${label}: matched pair ${id} below a No Match pair`);
          break;
        }
      }
    }
    // Tier A (hard): a pair giving k Tier A (other matched) above every pair not giving k Tier A,
    // unless the other pair gives the other partner Tier A under a hard rule (a clash).
    // An answer against a partner's rule turns it off (DECISIONS.md #166), so check the rules
    // that still apply, not the ones the couple set.
    const tierARule = effectiveTierARule(r.graph.tierA);
    for (const k of [0, 1] as const) {
      if (tierARule[k] !== 'hard') continue;
      const o = 1 - k;
      for (const x of pairs) {
        if (x.tier[k] !== 'A' || x.programs[o] === NO_MATCH) continue;
        for (const y of pairs) {
          if (y.tier[k] === 'A') continue;
          const clash = tierARule[o] === 'hard' && y.tier[o] === 'A' && y.programs[k] !== NO_MATCH && x.tier[o] !== 'A';
          if (clash) continue;
          if (pos.get(x.id)! > pos.get(y.id)!) {
            fail(seed, `${label}: Tier A (partner ${k + 1}) broken: ${x.id} below ${y.id}`);
            return r;
          }
        }
      }
    }
  }
  // 5. Scores are finite.
  for (const [id, s] of list.scores) {
    if (!Number.isFinite(s.mean) || !Number.isFinite(s.sd)) {
      fail(seed, `${label}: non-finite score for ${id}`);
      break;
    }
  }
  return r;
}

const t0 = performance.now();
let checked = 0;
for (let seed = 1; seed <= runs; seed++) {
  const rng = createRng(seed * 7919);
  let input = randomInput(seed);
  let r;
  try {
    r = checkList(seed, input, 'initial');
  } catch (e) {
    fail(seed, `initial threw: ${(e as Error).message}`);
    continue;
  }
  checked++;
  if (r.pairs.length < 2) continue;

  // Answer some random questions (sometimes from both people, sometimes ties).
  const comparisons: Comparison[] = [];
  const nq = rng.int(0, 12);
  for (let q = 0; q < nq; q++) {
    const a = rng.pick(r.pairs).id;
    const b = rng.pick(r.pairs).id;
    if (a === b) continue;
    const winner = rng.next() < 0.1 ? 'tie' : rng.next() < 0.5 ? 'left' : 'right';
    comparisons.push({ id: `c${q}`, left: a, right: b, winner, seq: q, answeredBy: rng.next() < 0.2 ? 'u2' : 'u1' });
  }
  // Random pins, including drags.
  const pins: Pin[] = [];
  const np = rng.int(0, 4);
  for (let i = 0; i < np; i++) {
    const a = rng.pick(r.pairs).id;
    const b = rng.pick(r.pairs).id;
    if (a === b) continue;
    pins.push({
      id: `pin${i}`,
      higher: a,
      lower: b,
      source: rng.pick(['manual_drag', 'comparison'] as const),
      moved: rng.pick(['higher', 'lower'] as const),
    });
  }
  // Random exclusions.
  const exclusions =
    rng.next() < 0.3 ? [{ programA: rng.pick(r.pairs).programs[0], programB: rng.pick(r.pairs).programs[1] }] : [];
  input = { ...input, comparisons, pins, exclusions };
  try {
    r = checkList(seed, input, 'answered');
  } catch (e) {
    fail(seed, `answered threw: ${(e as Error).message}`);
    continue;
  }

  // Resolve every cycle by breaking a random link, as the Conflicts page does.
  for (let guard = 0; guard < 50; guard++) {
    const cycles = findCycles(r.graph);
    if (!cycles.length) break;
    const link = rng.pick(cycles[0]);
    const before = JSON.stringify([input.pins.length, input.exceptions.length]);
    input = breakLink(input, link);
    if (JSON.stringify([input.pins.length, input.exceptions.length]) === before) {
      fail(seed, `breakLink changed nothing for ${JSON.stringify(link)}`);
      break;
    }
    try {
      r = checkList(seed, input, `resolved#${guard}`);
    } catch (e) {
      fail(seed, `resolve threw: ${(e as Error).message}`);
      break;
    }
    if (guard === 49) fail(seed, 'cycles never resolved after 50 breaks');
  }

  // A permitted drag must land where it was dropped.
  if (!findCycles(r.graph).length && r.list.order.length >= 3) {
    const order = r.list.order;
    const i = rng.int(1, order.length - 1);
    const j = rng.int(0, i - 1);
    const moving = order[i];
    const target = order[j];
    const check = proposeMove(r.list, moving, target, 'higher');
    if (check.ok) {
      const dragged = { ...input, pins: [...input.pins, { ...check.pin, id: 'drag' }] };
      const r2 = checkList(seed, dragged, 'dragged');
      const at = r2.list.position.get(moving)!;
      if (at > r2.list.position.get(target)!) fail(seed, `drag up: ${moving} still below ${target}`);
      if (!findCycles(r2.graph).length && at !== j) {
        // Things that must stay above it come along, so it can land lower than j only if
        // ancestors came with it; it must never land higher than the target's old spot.
        if (at < j) fail(seed, `drag up: ${moving} landed at ${at}, above the target's spot ${j}`);
      }
    }
  }
}
const ms = performance.now() - t0;
console.log(`${checked} couples checked in ${(ms / 1000).toFixed(1)} s`);
if (failures.length) {
  console.log(`${failures.length} failures:`);
  for (const f of failures.slice(0, 40)) console.log('  ' + f);
  process.exitCode = 1;
} else console.log('no invariant failures');
