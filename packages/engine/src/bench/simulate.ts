/**
 * Simulated couples for the learning benchmark (spec test 7). Not exported from
 * the package entry point: it is a development tool.
 *
 * A simulated couple has hidden "true" model parameters. Their true list is what
 * the engine would produce if it knew those parameters exactly. They answer the
 * engine's questions by comparing true scores, and a fraction of answers are
 * flipped at random to model noise. We then measure how close the engine's list
 * gets to their true list.
 */
import { buildCandidates, splitPairId } from '../candidates';
import { mootWitnesses } from '../equivalence';
import { PRIOR_LOG_SD, withDefaults } from '../defaults';
import { buildLayout, pairFeatures, dot, paramsToTheta } from '../features';
import { addEdge, buildConstraintGraph, type Graph } from '../graph';
import { LATENT_DIM, fitModel, latentDim, latentToParams, priorPosterior } from '../learning';
import { allOpenQuestions, nextQuestions } from '../questions';
import { rankPairs } from '../rank';
import { createRng } from '../rng';
import { scorePairs } from '../scoring';
import { NO_MATCH, type Pair, type PartnerIndex } from '../types';
import type { Comparison, CoupleSettings, EngineInput, ModelLayout, ModelParams, PairId, ProgramInfo, RankEntry, Tier } from '../types';

const METROS = [
  { name: 'Boston', lat: 42.36, lon: -71.06, cbsa: '14460' },
  { name: 'New York', lat: 40.75, lon: -73.99, cbsa: '35620' },
  { name: 'Baltimore', lat: 39.29, lon: -76.61, cbsa: '12580' },
  { name: 'Washington', lat: 38.9, lon: -77.03, cbsa: '47900' },
  { name: 'Philadelphia', lat: 39.95, lon: -75.17, cbsa: '37980' },
  { name: 'Chicago', lat: 41.88, lon: -87.63, cbsa: '16980' },
  { name: 'San Francisco', lat: 37.77, lon: -122.42, cbsa: '41860' },
  { name: 'San Jose', lat: 37.34, lon: -121.89, cbsa: '41940' },
  { name: 'Houston', lat: 29.76, lon: -95.37, cbsa: '26420' },
] as const;

/** A realistic-looking couple: ~15 programs each spread over a handful of shared metros. */
export function simulatedInput(
  seed: number,
  perPartner = 15,
  settings: Partial<CoupleSettings> = {},
  opts: { tierA?: number } = {},
): EngineInput {
  const rng = createRng(seed);
  // Each couple applies in a subset of metros (that's what makes "together" possible).
  const metros = [...METROS].sort(() => rng.next() - 0.5).slice(0, 6);
  const programs: Record<string, ProgramInfo> = {};
  const lists: [RankEntry[], RankEntry[]] = [[], []];
  for (const k of [0, 1] as const) {
    const drawnA = rng.int(1, 3);
    const nA = opts.tierA ?? drawnA; // the draw still happens, so the rest of the couple is unchanged
    const nB = rng.int(5, 8);
    for (let i = 0; i < perPartner; i++) {
      const m = rng.pick(metros);
      const id = `p${k + 1}-${i}`;
      programs[id] = {
        id,
        name: `${m.name} ${k === 0 ? 'IM' : 'Peds'} ${i + 1}`,
        lat: m.lat + (rng.next() - 0.5) * 0.2,
        lon: m.lon + (rng.next() - 0.5) * 0.2,
        cbsaCode: m.cbsa,
      };
      const tier: Tier = i < nA ? 'A' : i < nA + nB ? 'B' : 'C';
      lists[k].push({ programId: id, rank: i + 1, tier, acceptable: true });
    }
  }
  return {
    programs,
    lists,
    settings: withDefaults({ tierAPriority: 'case_by_case', ...settings }),
    pins: [],
    exclusions: [],
    exceptions: [],
    comparisons: [],
    seed,
  };
}

/** Log-sd of the hidden couples' gaps between neighbouring programs, whatever the model assumes. */
export const TRUE_SPACING_LOG_SD = 0.8;

/**
 * Multiplies the hidden couple's A–B gap (both partners) and the step from "drivable" to
 * "apart" in the distance penalty. abGap < 1 and apart > 1 make a couple likelier to take
 * Tier B together over Tier A apart. The prior keeps A > B > C either way (DECISIONS.md #17).
 */
export interface HiddenShift {
  abGap?: number;
  apart?: number;
}

/**
 * Hidden parameters drawn from the prior. With a layout, the couple's true program
 * values are unevenly spaced within each tier (log-sd TRUE_SPACING_LOG_SD per gap).
 */
export function hiddenParams(seed: number, layout?: ModelLayout, shift: HiddenShift = {}): ModelParams {
  const rng = createRng(seed ^ 0x5bd1e995);
  const extra = createRng(seed ^ 0x68e31da4);
  const z = Array.from({ length: LATENT_DIM }, () => rng.normal());
  // Same draws, moved along the prior's own axes (latent layout: learning.ts).
  if (shift.abGap) for (const i of [3, 7]) z[i] += Math.log(shift.abGap) / PRIOR_LOG_SD.gap;
  if (shift.apart) z[10] += Math.log(shift.apart) / PRIOR_LOG_SD.pen;
  const scale = TRUE_SPACING_LOG_SD / PRIOR_LOG_SD.spacing;
  for (let d = LATENT_DIM; d < latentDim(layout); d++) z.push(scale * extra.normal());
  return latentToParams(z, layout);
}

/** The layout simulateCouple uses for an input (for drawing uneven hidden values). */
export function simulatedLayout(input: EngineInput): ModelLayout {
  return buildLayout(buildCandidates(input));
}

/** Kendall's tau between the true order and the engine's order, over the true top `k`. */
export function kendallTau(trueOrder: PairId[], position: Map<PairId, number>, k = 100): number {
  const items = trueOrder.slice(0, k);
  let concordant = 0;
  let discordant = 0;
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const d = position.get(items[i])! - position.get(items[j])!;
      if (d < 0) concordant++;
      else if (d > 0) discordant++;
    }
  }
  return concordant + discordant ? (concordant - discordant) / (concordant + discordant) : 1;
}

/**
 * Kendall's tau over the true top `k`, counting only the orderings that can change
 * where the couple matches: a pair of rows is left out when a pair from their box (see
 * mootWitnesses) is above both in the true order.
 */
export function kendallTauRelevant(trueOrder: PairId[], position: Map<PairId, number>, k = 100): number {
  const truePos = new Map(trueOrder.map((id, i) => [id, i]));
  const items = trueOrder.slice(0, k);
  let concordant = 0;
  let discordant = 0;
  for (let i = 0; i < items.length; i++) {
    const x = splitPairId(items[i]);
    for (let j = i + 1; j < items.length; j++) {
      // i < j, so a witness above row i is above both.
      if (mootWitnesses(x, splitPairId(items[j])).some((c) => (truePos.get(c) ?? Infinity) < i)) continue;
      const d = position.get(items[i])! - position.get(items[j])!;
      if (d < 0) concordant++;
      else if (d > 0) discordant++;
    }
  }
  return concordant + discordant ? (concordant - discordant) / (concordant + discordant) : 1;
}

export interface SimulationOptions {
  strategy: 'active' | 'random';
  questions?: number;
  noise?: number;
  particles?: number;
  topK?: number;
  /** true = the model also learns a value per program (off in the app; DECISIONS.md #119). */
  perProgram?: boolean;
  /**
   * Settings the engine uses, when different from the couple's true ones (input.settings,
   * which build the true order). For comparing rule sets against the same hidden couple.
   */
  engineSettings?: Partial<CoupleSettings>;
  /**
   * The couple never drops a Tier A program to be together: their true order puts every pair
   * that gives a partner Tier A (other partner matched) above every pair that doesn't, Tier A
   * clashes left to the score. The engine has no such rule (DECISIONS.md #152).
   */
  trueTierARule?: boolean;
  /** The tiers the engine is told, when different from the couple's true ones (same programs and ranks). */
  engineTiers?: (k: PartnerIndex, rank: number, trueTier: Tier) => Tier;
}

export interface SimulationResult {
  tauBefore: number;
  tauAfter: number;
  tauByQuestion: number[];
  /** Same, counting only orderings that can change the outcome (kendallTauRelevant). */
  relevantBefore: number;
  relevantAfter: number;
  answered: number;
}

export function simulateCouple(input: EngineInput, truth: ModelParams, opts: SimulationOptions): SimulationResult {
  const { strategy, questions = 40, noise = 0.1, particles, topK = 100, perProgram = false } = opts;
  const rng = createRng(input.seed * 31 + (strategy === 'active' ? 1 : 2));
  const pairs = buildCandidates(input);
  const graph = buildConstraintGraph(pairs, input);
  if (opts.trueTierARule) addTierARule(graph);
  let engineInput: EngineInput = opts.engineSettings ? { ...input, settings: { ...input.settings, ...opts.engineSettings } } : input;
  const relabel = opts.engineTiers;
  if (relabel) {
    const lists = engineInput.lists.map((l, k) =>
      l.map((e) => ({ ...e, tier: relabel(k as PartnerIndex, e.rank, e.tier as Tier) })),
    ) as EngineInput['lists'];
    engineInput = { ...engineInput, lists };
  }
  const enginePairs = relabel ? buildCandidates(engineInput) : pairs;
  const layout = buildLayout(pairs);

  const truePosterior = { particles: [truth], weights: [1], layout };
  const trueOrder = rankPairs(graph, scorePairs(pairs, truePosterior, input.settings), { length: 10_000 }).order;
  const truePos = new Map(trueOrder.map((id, i) => [id, i]));

  const prior = priorPosterior(input.seed, particles, perProgram ? layout : undefined);
  const comparisons: Comparison[] = [];
  const tauByQuestion: number[] = [];
  const relevant: number[] = [];
  const fit = () => fitModel(prior, comparisons, { pairs: enginePairs, settings: engineInput.settings, seed: input.seed });

  for (let q = 0; q <= questions; q++) {
    const posterior = fit();
    // As in the app, every answer so far holds in the list (answers are hard rules).
    const answered = buildConstraintGraph(enginePairs, { ...engineInput, comparisons });
    const list = rankPairs(answered, scorePairs(enginePairs, posterior, engineInput.settings), { length: 10_000 });
    tauByQuestion.push(kendallTau(trueOrder, list.position, topK));
    relevant.push(kendallTauRelevant(trueOrder, list.position, topK));
    if (q === questions) break;

    const pick =
      strategy === 'active'
        ? nextQuestions(list, posterior, 1, { comparisons })[0]
        : (() => {
            const open = allOpenQuestions(list, posterior, { comparisons });
            return open.length ? open[Math.floor(rng.next() * open.length)] : undefined;
          })();
    if (!pick) break;

    // The couple answers from their true order (their true rules included), not the bare score.
    let winner: Comparison['winner'] = truePos.get(pick.left)! <= truePos.get(pick.right)! ? 'left' : 'right';
    if (rng.next() < noise) winner = winner === 'left' ? 'right' : 'left';
    comparisons.push({ id: `q${q + 1}`, left: pick.left, right: pick.right, winner, seq: q + 1 });
  }

  return {
    tauBefore: tauByQuestion[0],
    tauAfter: tauByQuestion[tauByQuestion.length - 1],
    tauByQuestion,
    relevantBefore: relevant[0],
    relevantAfter: relevant[relevant.length - 1],
    answered: comparisons.length,
  };
}

/** Orderings the removed Tier A rule imposed for partner k: x gives k Tier A (other matched), y doesn't; clashes excluded. */
function tierARuled(px: Pair, py: Pair, k: PartnerIndex): boolean {
  const o = (1 - k) as PartnerIndex;
  const top = (p: Pair, j: PartnerIndex) => p.tier[j] === 'A' && p.programs[1 - j] !== NO_MATCH;
  return top(px, k) && py.tier[k] !== 'A' && !(top(py, o) && px.tier[o] !== 'A');
}

/** Adds the removed Tier A rule's orderings to a graph, for simulated couples who follow it. */
function addTierARule(g: Graph): void {
  for (const k of [0, 1] as const) {
    for (let x = 0; x < g.n; x++) {
      for (let y = 0; y < g.n; y++) {
        if (tierARuled(g.pairs[x], g.pairs[y], k)) addEdge(g, x, y, { kind: 'pin', source: 'conflict_resolution' });
      }
    }
  }
}

export interface TierAViolations {
  /** Orderings the removed hard Tier A rules (both partners) imposed, Tier A clashes left out. */
  ruled: number;
  /** Of those, how many the couple's bare score reverses (Tier B or C nearer beats Tier A). */
  violated: number;
  /** Same two counts, only orderings inside the score's top `topK` that can change the match. */
  ruledRelevant: number;
  violatedRelevant: number;
}

/**
 * How often a hidden couple's own score disagrees with the removed hard Tier A rule: for each
 * ordering the rule imposes (partner k at Tier A with the other matched, above a pair where
 * k isn't in Tier A), does the bare score (no Tier A rule at all) agree?
 */
export function tierAViolations(input: EngineInput, truth: ModelParams, topK = 100): TierAViolations {
  const { settings } = input;
  const pairs = buildCandidates(input);
  const layout = buildLayout(pairs);
  const theta = paramsToTheta(truth, layout);
  const score = pairs.map((p) => dot(theta, pairFeatures(p, settings, layout).phi));
  const order = rankPairs(buildConstraintGraph(pairs, input), scorePairs(pairs, { particles: [truth], weights: [1], layout }, settings), {
    length: 10_000,
  }).order;
  const pos = new Map(order.map((id, i) => [id, i]));
  const out: TierAViolations = { ruled: 0, violated: 0, ruledRelevant: 0, violatedRelevant: 0 };
  for (const k of [0, 1] as const) {
    for (let x = 0; x < pairs.length; x++) {
      const px = pairs[x];
      for (let y = 0; y < pairs.length; y++) {
        const py = pairs[y];
        if (!tierARuled(px, py, k)) continue;
        const wrong = score[y] > score[x];
        out.ruled++;
        if (wrong) out.violated++;
        const [ix, iy] = [pos.get(px.id)!, pos.get(py.id)!];
        const hi = Math.min(ix, iy);
        if (Math.max(ix, iy) >= topK) continue;
        const [first, second] = ix < iy ? [px, py] : [py, px];
        if (mootWitnesses(splitPairId(first.id), splitPairId(second.id)).some((c) => (pos.get(c) ?? Infinity) < hi)) continue;
        out.ruledRelevant++;
        if (iy < ix) out.violatedRelevant++;
      }
    }
  }
  return out;
}

export type TierRelabel = NonNullable<SimulationOptions['engineTiers']>;

/** Every program in Tier B: the engine is told nothing about tiers. */
export const noTiers: TierRelabel = () => 'B';

/**
 * Carelessly marked tiers: each partner's A/B line moves by up to 2 programs and B/C line by
 * up to 3, either way (deterministic per couple). Ranks are unchanged.
 */
export function sloppyTiers(input: EngineInput): TierRelabel {
  const rng = createRng(input.seed ^ 0x1b873593);
  const lines = input.lists.map((list) => {
    const nA = list.filter((e) => e.tier === 'A').length;
    const nAB = list.filter((e) => e.tier !== 'C').length;
    const a = Math.max(0, nA + rng.int(-2, 2));
    return { a, ab: Math.max(a, nAB + rng.int(-3, 3)) };
  });
  return (k, rank) => (rank <= lines[k].a ? 'A' : rank <= lines[k].ab ? 'B' : 'C');
}
