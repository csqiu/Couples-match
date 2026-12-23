/**
 * Does the engine need to learn how much a couple weighs distance? Compares today's engine
 * with versions that use less distance, or none, against several kinds of simulated couple.
 *
 *   pnpm --filter @pairwise/engine exec tsx src/bench/distance.ts
 *     [--programs 15] [--couples 24] [--from 1] [--questions 80] [--noise 0.1]
 *     [--engines learned,fixed,...] [--worlds model,none,...] [--check]
 *     [--levels 2,3:unsure,...]   what the couple said about themselves (DECISIONS.md #177);
 *                                 ":unsure" = the partners' own answers were far apart
 *
 * Prints one JSON line per (couple kind, engine, seed). --check compares the `learned` engine
 * on `model` couples with simulateCouple, which it must reproduce exactly.
 *
 * The other benches draw couples from the engine's own distance model, so dropping distance
 * would lose by construction. Here most kinds of couple don't fit that model.
 */
import { buildCandidates } from '../candidates';
import { hardClosure, mustRankAbove } from '../closure';
import { DEFAULT_DISTANCE_LEVEL, PRIOR_LOG_SD } from '../defaults';
import { dot, pairFeatures, paramsToTheta } from '../features';
import { buildConstraintGraph, type Graph } from '../graph';
import { fitModel, priorPosterior } from '../learning';
import { nextQuestions } from '../questions';
import { rankPairs, type RankedList } from '../rank';
import { createRng } from '../rng';
import { scorePairs } from '../scoring';
import { learningStatus } from '../stopping';
import {
  NO_MATCH,
  type Comparison,
  type DistanceLevel,
  type EngineInput,
  type ModelParams,
  type Pair,
  type PairId,
  type Posterior,
} from '../types';
import { hiddenParams, kendallTauRelevant, simulateCouple, simulatedInput } from './simulate';

/**
 * model  — distance costs what the engine's model says, by band.
 * strong — the same, twice as much.
 * strongest — the same, four times as much.
 * together — any pair that is Together beats any pair that isn't.
 * none   — distance doesn't matter to them at all.
 * miles  — cost grows smoothly with miles; no bands.
 * messy  — how much being together is worth depends on the city, and every pair has its own
 *          appeal that neither rank lists nor distance explain.
 */
export const WORLDS = ['model', 'strong', 'none', 'miles', 'messy', 'strongest', 'together'] as const;
export type World = (typeof WORLDS)[number];

/**
 * learned   — today's engine.
 * fixed     — the default distance penalties, never updated by answers.
 * unweighed — no distance in the score. Distance still decides which "better for both" rules
 *             hold, and which questions are easy or trade-offs.
 * unweighed-same-questions — the same, but asks what today's engine would ask: the best case for
 *             ordering by rank lists and answers alone.
 * blind     — no distance anywhere; better for both always goes higher.
 * blind-no-rule — no distance anywhere, and no "better for both" rule (it isn't true when
 *             distance may matter), so any two pairs can be asked about.
 */
export const ENGINES = ['learned', 'fixed', 'unweighed', 'unweighed-same-questions', 'blind', 'blind-no-rule'] as const;
export type Engine = (typeof ENGINES)[number];

/** Removes the "better for both" edges (before anything has cached the graph's closure). */
function withoutDominance(g: Graph): Graph {
  for (const [key, reasons] of [...g.reasons]) {
    const kept = reasons.filter((r) => r.kind !== 'dominance');
    if (kept.length === reasons.length) continue;
    if (kept.length) {
      g.reasons.set(key, kept);
      continue;
    }
    const from = Math.floor(key / g.size);
    const to = key % g.size;
    g.reasons.delete(key);
    g.out[from] = g.out[from].filter((v) => v !== to);
    g.in[to] = g.in[to].filter((u) => u !== from);
  }
  return g;
}

const matched = (p: Pair) => p.programs[0] !== NO_MATCH && p.programs[1] !== NO_MATCH;
const hideDistance = (p: Pair): Pair => (matched(p) ? { ...p, band: 'together', distanceMi: null } : p);
const noPenalty = (post: Posterior): Posterior => ({
  ...post,
  particles: post.particles.map((p) => ({ ...p, pen: { commutable: 0, drivable: 0, apart: 0 } })),
});

/** What distance (and, for messy couples, anything else beyond the rank lists) costs a pair. */
function distanceCost(world: World, input: EngineInput, truth: ModelParams): (p: Pair) => number {
  const rng = createRng(input.seed ^ 0x3c6ef372);
  const band = (p: Pair) => (p.band === 'together' || p.band === 'no_match' ? 0 : truth.pen[p.band]);
  const cityWorth = new Map<string, number>();
  const own = new Map<PairId, number>();
  return (p) => {
    if (!matched(p)) return 0;
    switch (world) {
      case 'model':
        return band(p);
      case 'strong':
        return 2 * band(p);
      case 'strongest':
        return 4 * band(p);
      case 'together':
        return 2 * band(p) + (p.band === 'together' ? 0 : 50);
      case 'none':
        return 0;
      case 'miles':
        return truth.pen.apart * (1 - Math.exp(-p.distanceMi! / 200) + (0.2 * p.distanceMi!) / 2500);
      case 'messy': {
        if (!own.has(p.id)) own.set(p.id, 0.15 * rng.normal());
        const city = input.programs[p.programs[0]].cbsaCode!;
        if (!cityWorth.has(city)) cityWorth.set(city, 0.3 + 1.4 * rng.next());
        const together = p.band === 'together' ? truth.pen.apart * (1 - cityWorth.get(city)!) : band(p);
        return together + own.get(p.id)!;
      }
    }
  };
}

/** Chance that a list gives the couple a different match from their true list, over random interview luck. */
function matchOutcomes(input: EngineInput, pairs: Pair[], trueOrder: PairId[], draws = 2000) {
  const byId = new Map(pairs.map((p) => [p.id, p]));
  const rng = createRng(input.seed ^ 0x1f83d9ab);
  const refs = input.lists.map((l) => l.map((e) => e.programId));
  const odds = refs.map((l) => l.map(() => 0.1 + 0.5 * rng.next()));
  const luck = Array.from({ length: draws }, () => {
    const open = new Set<string>([NO_MATCH]);
    refs.forEach((l, k) => l.forEach((id, i) => rng.next() < odds[k][i] && open.add(id)));
    return open;
  });
  const result = (order: PairId[]) =>
    luck.map((open) => {
      const id = order.find((x) => byId.get(x)!.programs.every((r) => open.has(r)));
      return id === undefined ? null : byId.get(id)!;
    });
  const want = result(trueOrder);
  return (order: PairId[]) => {
    const got = result(order);
    let different = 0;
    let apartInstead = 0;
    got.forEach((g, i) => {
      const w = want[i];
      if (g?.id === w?.id) return;
      different++;
      if (w?.band === 'together' && g?.band !== 'together') apartInstead++;
    });
    return { different: different / draws, apartInstead: apartInstead / draws };
  };
}

export function simulateDistance(
  world: World,
  engine: Engine,
  seed: number,
  perPartner: number,
  questions: number,
  noise: number,
  level: DistanceLevel = DEFAULT_DISTANCE_LEVEL,
  unsure = false,
) {
  const input = simulatedInput(seed, perPartner);
  const settings = { ...input.settings, distanceLevel: level, distanceUnsure: unsure };
  input.settings = settings;
  const truth = hiddenParams(seed);
  const pairs = buildCandidates(input);
  const blindPairs = pairs.map(hideDistance);
  const byId = new Map(pairs.map((p) => [p.id, p]));

  // The couple: their rank lists, minus what distance costs them. Their list keeps the No
  // Match rule, but not "better for both", which some of these couples don't follow.
  const theta = paramsToTheta({ ...truth, pen: { commutable: 0, drivable: 0, apart: 0 } });
  const cost = distanceCost(world, input, truth);
  const worth = new Map(pairs.map((p) => [p.id, dot(theta, pairFeatures(p, settings).phi) - cost(p)]));
  const trueGraph = withoutDominance(buildConstraintGraph(pairs, input));
  const trueOrder = rankPairs(trueGraph, new Map([...worth].map(([id, mean]) => [id, { mean, sd: 0 }])), {
    length: 10_000,
  }).order;
  const trueClosure = hardClosure(trueGraph);
  const rng = createRng(seed * 31 + 1);
  const answer = (left: PairId, right: PairId): Comparison['winner'] => {
    const [l, r] = [trueGraph.index.get(left)!, trueGraph.index.get(right)!];
    const leftWins = mustRankAbove(trueClosure, l, r)
      ? true
      : mustRankAbove(trueClosure, r, l)
        ? false
        : worth.get(left)! >= worth.get(right)!;
    return rng.next() < noise !== leftWins ? 'left' : 'right';
  };

  // The engine.
  const weighs = engine === 'learned' || engine === 'fixed';
  const isBlind = engine === 'blind' || engine === 'blind-no-rule';
  const seen = isBlind ? blindPairs : pairs;
  const learnedPenSd = PRIOR_LOG_SD.pen;
  const comparisons: Comparison[] = [];
  const build = () => {
    const g = buildConstraintGraph(seen, { ...input, comparisons });
    return engine === 'blind-no-rule' ? withoutDominance(g) : g;
  };
  const fit = (withDistance: boolean) => {
    const post = fitModel(priorPosterior(seed, undefined, undefined, settings), comparisons, {
      pairs: withDistance ? pairs : blindPairs,
      settings,
      seed,
    });
    return withDistance ? post : noPenalty(post);
  };
  const relevant: number[] = [];
  const lists: RankedList[] = [];
  let doneAt: number | null = null;
  try {
    if (engine === 'fixed') PRIOR_LOG_SD.pen = 0;
    for (let q = 0; q <= questions; q++) {
      const posterior = fit(weighs);
      const list = rankPairs(build(), scorePairs(seen, posterior, settings), { length: 10_000 });
      relevant.push(kendallTauRelevant(trueOrder, list.position));
      lists.push(list);
      if (doneAt === null && learningStatus(list, posterior, comparisons).done) doneAt = q;
      if (q === questions) break;
      let [askList, askPosterior] = [list, posterior];
      if (engine === 'unweighed-same-questions') {
        askPosterior = fit(true);
        askList = rankPairs(build(), scorePairs(pairs, askPosterior, settings), { length: 10_000 });
      }
      const pick = nextQuestions(askList, askPosterior, 1, { comparisons })[0];
      if (!pick) break;
      comparisons.push({
        id: `q${q + 1}`,
        left: pick.left,
        right: pick.right,
        winner: answer(pick.left, pick.right),
        seq: q + 1,
      });
    }
  } finally {
    PRIOR_LOG_SD.pen = learnedPenSd;
  }

  const outcome = matchOutcomes(input, pairs, trueOrder);
  const last = lists.length - 1;
  const at = [0, 10, 20, 40, 80, 120].filter((q) => q <= questions);
  const top = trueOrder.slice(0, 20).filter((id) => byId.get(id)!.band === 'together').length;
  return {
    world,
    engine,
    level,
    unsure,
    perPartner,
    seed,
    noise,
    at,
    relevant: at.map((q) => relevant[Math.min(q, last)]),
    match: at.map((q) => outcome(lists[Math.min(q, last)].order)),
    answered: comparisons.length,
    doneAt,
    relevantAtDone: doneAt === null ? null : relevant[doneAt],
    /** Together pairs in the couple's true top 20. */
    trueTogetherTop20: top,
    relevantByQuestion: relevant,
  };
}

const args = process.argv.slice(2);
const opt = (name: string, dflt: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : dflt;
};
const perPartner = Number(opt('programs', '15'));
const couples = Number(opt('couples', '24'));
const from = Number(opt('from', '1'));
const questions = Number(opt('questions', '80'));
const noise = Number(opt('noise', '0.1'));

for (let seed = from; seed < from + couples; seed++) {
  if (args.includes('--check')) {
    const a = simulateDistance('model', 'learned', seed, perPartner, questions, noise).relevantByQuestion;
    const b = simulateCouple(simulatedInput(seed, perPartner), hiddenParams(seed), {
      strategy: 'active',
      questions,
      noise,
    }).relevantByQuestion;
    const same = a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < 1e-12);
    console.log(`couple ${seed}: ${same ? 'same' : 'DIFFERENT'} (${a.at(-1)} / ${b.at(-1)})`);
    continue;
  }
  for (const world of opt('worlds', WORLDS.join(',')).split(',') as World[]) {
    for (const engine of opt('engines', ENGINES.join(',')).split(',') as Engine[]) {
      for (const said of opt('levels', String(DEFAULT_DISTANCE_LEVEL)).split(',')) {
        const [level, unsure] = said.split(':');
        const { relevantByQuestion: _, ...row } = simulateDistance(
          world,
          engine,
          seed,
          perPartner,
          questions,
          noise,
          Number(level) as DistanceLevel,
          unsure === 'unsure',
        );
        console.log(JSON.stringify(row));
      }
    }
  }
}
