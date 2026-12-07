/**
 * Choosing the next comparison (Section 5.6) and knowing when to stop.
 */
import { stronglyConnected } from './conflicts';
import {
  ASK_MIN_UNCERTAINTY,
  CALIBRATION_QUESTIONS,
  IMPACT_FOCUS_TOP,
  IMPACT_TAIL_WEIGHT,
  CALIBRATION_SEARCH_DEPTHS,
  MOOT_CONFIDENCE,
  STOP_ADJACENT_FRACTION,
  STOP_ORDER_CONFIDENCE,
  STOP_TOP,
  TIER_CLASH_BOOST,
  TRADEOFF_BOOST,
  questionWindow,
} from './defaults';
import { THETA_DIM, pairFeatures, type PairFeatures } from './features';
import { mootWitnesses } from './equivalence';
import { isHub, type Graph } from './graph';
import { linearMoments, orderConfidence, posteriorMoments, predictiveApprox, type PosteriorMoments } from './posterior';
import type { RankedList } from './rank';
import { effectiveComparisons } from './conflicts';
import { NO_MATCH, type Band, type Comparison, type Pair, type PairId, type Pin, type Posterior } from './types';

// ---------------------------------------------------------------------------
// Reachability in the hard graph

export interface Closure {
  words: number;
  /** reach[u] has bit v set when pair u must rank above pair v. */
  reach: Uint32Array[];
}

const closureCache = new WeakMap<Graph, Closure>();

/** Transitive closure over real pairs (edges inside unresolved cycles are ignored, as in ranking). */
export function hardClosure(g: Graph): Closure {
  const cached = closureCache.get(g);
  if (cached) return cached;
  const { compOf, comps } = stronglyConnected(g);
  const cyclic = comps.some((c) => c.length > 1);
  const ignore = (u: number, v: number) => cyclic && compOf[u] === compOf[v];

  // Topological order of all nodes (hubs included).
  const indeg = new Int32Array(g.size);
  for (let u = 0; u < g.size; u++) for (const v of g.out[u]) if (!ignore(u, v)) indeg[v]++;
  const topo: number[] = [];
  for (let u = 0; u < g.size; u++) if (indeg[u] === 0) topo.push(u);
  for (let i = 0; i < topo.length; i++) {
    for (const v of g.out[topo[i]]) if (!ignore(topo[i], v) && --indeg[v] === 0) topo.push(v);
  }

  const words = Math.ceil(g.n / 32);
  const reach = Array.from({ length: g.size }, () => new Uint32Array(words));
  for (let i = topo.length - 1; i >= 0; i--) {
    const u = topo[i];
    const ru = reach[u];
    for (const v of g.out[u]) {
      if (ignore(u, v)) continue;
      if (!isHub(g, v)) ru[v >>> 5] |= 1 << (v & 31);
      const rv = reach[v];
      for (let w = 0; w < words; w++) ru[w] |= rv[w];
    }
  }
  const c = { words, reach };
  closureCache.set(g, c);
  return c;
}

export function mustRankAbove(c: Closure, u: number, v: number): boolean {
  return (c.reach[u][v >>> 5] & (1 << (v & 31))) !== 0;
}

export function hardOrdered(c: Closure, u: number, v: number): boolean {
  return mustRankAbove(c, u, v) || mustRankAbove(c, v, u);
}

// ---------------------------------------------------------------------------
// Questions

export interface Question {
  /** Currently higher in the list. */
  left: PairId;
  right: PairId;
  /** Posterior-predictive probability the couple prefers `left`. */
  pLeft: number;
  /** 1 − |2p − 1| with p = posterior probability that `left` truly scores higher. */
  uncertainty: number;
  /** Weighted number of list positions that would change if the order flipped. */
  impact: number;
  /** True when one pair is closer together and the other is better for at least one partner. */
  tradeoff: boolean;
  /** One pair gives one partner Tier A, the other pair the other partner: left to the couple. */
  clash: boolean;
  /** The two pairs share a program, or one of them is Together (isEasyComparison). */
  easy: boolean;
  value: number;
  kind: 'calibration' | 'active';
}

export interface QuestionOptions {
  /** Answers so far (to skip questions already asked and to decide on calibration). */
  comparisons?: Comparison[];
  /** How many list positions apart two pairs may be. Default: listWindow(list.graph). */
  window?: number;
  /** Questions (questionKey) the couple chose to come back to later: not asked for now. */
  skip?: Iterable<string>;
  /**
   * Experimental (bench only). 'only': ask just the comparisons that are easy to picture
   * (isEasyComparison). 'first': ask those while any is useful, then fall back to every
   * open question, so rows that only a harder comparison can settle still get asked.
   * Either way, a question that puts the partners at odds is swapped for the simpler
   * question from its box that settles it, when there is one (boxShortcut).
   */
  easy?: 'only' | 'first';
}

/**
 * The question window for a couple: questionWindow(n, m), with n and m the number of
 * acceptable programs on each partner's list (read from the candidate pairs).
 */
export function listWindow(g: Graph): number {
  const programs: [Set<string>, Set<string>] = [new Set(), new Set()];
  for (const p of g.pairs) {
    for (const k of [0, 1] as const) if (p.programs[k] !== NO_MATCH) programs[k].add(p.programs[k]);
  }
  return questionWindow(programs[0].size, programs[1].size);
}

const BAND_ORDER: Record<Band, number> = { together: 0, commutable: 1, drivable: 2, apart: 3, no_match: 4 };

/** One key per question, whichever pair is on the left. */
export function questionKey(a: PairId, b: PairId): string {
  return a < b ? `${a}#${b}` : `${b}#${a}`;
}

/** x gives one partner Tier A (and not the other) and y the reverse: the Tier A rules leave these to the couple. */
export function isTierClash(x: Pair, y: Pair): boolean {
  const onlyA = (p: Pair, k: 0 | 1) => p.tier[k] === 'A' && p.tier[1 - k] !== 'A';
  return (onlyA(x, 0) && onlyA(y, 1)) || (onlyA(x, 1) && onlyA(y, 0));
}

/** Each partner gets a better program in a different pair: one gains where the other gives way. */
export function isAtOdds(x: Pair, y: Pair): boolean {
  return Math.sign(x.rank[0] - y.rank[0]) * Math.sign(x.rank[1] - y.rank[1]) < 0;
}

/**
 * A comparison that is easy to picture: the two pairs share a program (one partner's
 * outcome is the same in both), or one of the pairs is Together and the partners aren't
 * at odds (isAtOdds).
 */
export function isEasyComparison(x: Pair, y: Pair): boolean {
  if (x.programs[0] === y.programs[0] || x.programs[1] === y.programs[1]) return true;
  return (x.band === 'together' || y.band === 'together') && !isAtOdds(x, y);
}

/** One pair is closer together while the other gives at least one partner a better program. */
export function isTradeoff(x: Pair, y: Pair): boolean {
  const bx = BAND_ORDER[x.band];
  const by = BAND_ORDER[y.band];
  if (bx === by || x.band === 'no_match' || y.band === 'no_match') return false;
  const [near, far] = bx < by ? [x, y] : [y, x];
  return far.rank[0] < near.rank[0] || far.rank[1] < near.rank[1];
}

interface Ctx {
  g: Graph;
  closure: Closure;
  moments: PosteriorMoments;
  features: PairFeatures[];
  position: Int32Array;
  impactPrefix: Float64Array;
  asked: Set<string>;
  /** Scratch space for feature differences. */
  diff: Float64Array;
  easy?: 'only' | 'first';
}

function makeCtx(
  list: RankedList,
  posterior: Posterior,
  comparisons: Comparison[],
  skip: Iterable<string> = [],
  easy?: 'only' | 'first',
): Ctx {
  const g = list.graph;
  const position = new Int32Array(g.n);
  list.order.forEach((id, i) => (position[g.index.get(id)!] = i));
  const impactPrefix = new Float64Array(list.order.length + 1);
  for (let i = 0; i < list.order.length; i++) {
    impactPrefix[i + 1] = impactPrefix[i] + (i < IMPACT_FOCUS_TOP ? 1 : IMPACT_TAIL_WEIGHT);
  }
  return {
    g,
    closure: hardClosure(g),
    moments: posteriorMoments(posterior),
    features: g.pairs.map((p) => pairFeatures(p, g.settings, posterior.layout)),
    position,
    impactPrefix,
    asked: new Set([...comparisons.map((c) => questionKey(c.left, c.right)), ...skip]),
    diff: new Float64Array(posterior.layout?.dim ?? THETA_DIM),
    easy,
  };
}

function evaluate(ctx: Ctx, u: number, v: number, kind: Question['kind']): Question {
  // Orient so `left` is the one currently higher.
  if (ctx.position[u] > ctx.position[v]) [u, v] = [v, u];
  const fu = ctx.features[u];
  const fv = ctx.features[v];
  const diff = ctx.diff;
  for (let i = 0; i < diff.length; i++) diff[i] = fu.phi[i] - fv.phi[i];
  const { mean, variance } = linearMoments(ctx.moments, diff, fu.bonus - fv.bonus);
  // Display probability: what the couple is predicted to answer (includes answer noise).
  const pLeft = predictiveApprox(mean, variance);
  // Selection uses how sure the model is of the *order* itself (parameter uncertainty only):
  // two pairs the model is confident are near-equal teach it little. See DECISIONS.md.
  const uncertainty = 1 - Math.abs(2 * orderConfidence(mean, variance) - 1);
  const impact = ctx.impactPrefix[ctx.position[v] + 1] - ctx.impactPrefix[ctx.position[u]];
  const tradeoff = isTradeoff(ctx.g.pairs[u], ctx.g.pairs[v]);
  const clash = isTierClash(ctx.g.pairs[u], ctx.g.pairs[v]);
  return {
    left: ctx.g.pairs[u].id,
    right: ctx.g.pairs[v].id,
    pLeft,
    uncertainty,
    impact,
    tradeoff,
    clash,
    easy: isEasyComparison(ctx.g.pairs[u], ctx.g.pairs[v]),
    value: uncertainty * impact * (tradeoff ? TRADEOFF_BOOST : 1) * (clash ? TIER_CLASH_BOOST : 1),
    kind,
  };
}

/** True when pair u is above pair v by a hard rule, or in the current list with confidence ≥ MOOT_CONFIDENCE. */
function surelyAbove(ctx: Ctx, u: number, v: number): boolean {
  if (mustRankAbove(ctx.closure, u, v)) return true;
  if (ctx.position[u] > ctx.position[v]) return false;
  const fu = ctx.features[u];
  const fv = ctx.features[v];
  const diff = ctx.diff;
  for (let i = 0; i < diff.length; i++) diff[i] = fu.phi[i] - fv.phi[i];
  const { mean, variance } = linearMoments(ctx.moments, diff, fu.bonus - fv.bonus);
  return orderConfidence(mean, variance) >= MOOT_CONFIDENCE;
}

/**
 * True when the order of u and v can never decide where the couple matches: some pair
 * from their box (see mootWitnesses) is above both. If u and v are both reachable, that
 * pair is too, and the Match stops there first. Witnesses are the swapped pairs
 * (a1, b2) and (a2, b1) and the pairs with one partner at No Match; a pair that puts
 * both partners at one program never counts, since it needs two positions at once.
 */
export function isMootComparison(g: Graph, u: number, v: number, above: (c: number, x: number) => boolean): boolean {
  for (const id of mootWitnesses(g.pairs[u].programs, g.pairs[v].programs)) {
    const c = g.index.get(id);
    if (c !== undefined && above(c, u) && above(c, v)) return true;
  }
  return false;
}

function moot(ctx: Ctx, u: number, v: number): boolean {
  return isMootComparison(ctx.g, u, v, (c, x) => surelyAbove(ctx, c, x));
}

/** Every open question: pairs not ordered by the hard graph, within `window` positions, not yet asked, not moot. */
function openQuestions(list: RankedList, ctx: Ctx, window: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  const order = list.order.map((id) => ctx.g.index.get(id)!);
  for (let i = 0; i < order.length; i++) {
    for (let j = i + 1; j <= i + window && j < order.length; j++) {
      const u = order[i];
      const v = order[j];
      if (hardOrdered(ctx.closure, u, v)) continue;
      if (ctx.asked.has(questionKey(ctx.g.pairs[u].id, ctx.g.pairs[v].id))) continue;
      if (moot(ctx, u, v)) continue;
      out.push([u, v]);
    }
  }
  return out;
}

/**
 * For a question that puts the partners at odds, the simpler question that settles it.
 * S is the pair from their box that gives each partner their better program. When a rule
 * already puts S above one of the two, comparing S with the other one decides both: if S
 * loses, the other pair is above both; if S wins, S is above both and their order is moot.
 * The two pairs asked about share a program. Null when there is no such shortcut, or it
 * can't be asked (already answered, or moot itself).
 */
function boxShortcut(ctx: Ctx, u: number, v: number): [number, number] | null {
  const x = ctx.g.pairs[u];
  const y = ctx.g.pairs[v];
  if (!isAtOdds(x, y)) return null;
  const id = x.rank[0] < y.rank[0] ? `${x.programs[0]}|${y.programs[1]}` : `${y.programs[0]}|${x.programs[1]}`;
  const s = ctx.g.index.get(id);
  if (s === undefined) return null;
  const aboveU = mustRankAbove(ctx.closure, s, u);
  const aboveV = mustRankAbove(ctx.closure, s, v);
  if (aboveU === aboveV) return null;
  const other = aboveU ? v : u;
  if (hardOrdered(ctx.closure, s, other)) return null;
  if (ctx.asked.has(questionKey(ctx.g.pairs[s].id, ctx.g.pairs[other].id))) return null;
  if (moot(ctx, s, other)) return null;
  return [s, other];
}

/** The open questions for this couple: openQuestions, with the `easy` option applied. */
function candidatePairs(list: RankedList, ctx: Ctx, window: number): Array<[number, number]> {
  const open = openQuestions(list, ctx, window);
  if (!ctx.easy) return open;
  const seen = new Set<string>();
  const out: Array<[number, number]> = [];
  for (const [u, v] of open) {
    const [a, b] = boxShortcut(ctx, u, v) ?? [u, v];
    const key = questionKey(ctx.g.pairs[a].id, ctx.g.pairs[b].id);
    if (seen.has(key)) continue;
    seen.add(key);
    if (ctx.easy === 'only' && !isEasyComparison(ctx.g.pairs[a], ctx.g.pairs[b])) continue;
    out.push([a, b]);
  }
  return out;
}

const useful = (q: Question) => q.uncertainty > ASK_MIN_UNCERTAINTY;

/** With easy: 'first', the easy questions while any of them is useful; otherwise every question. */
function easyFirst(ctx: Ctx, qs: Question[]): Question[] {
  if (ctx.easy !== 'first') return qs;
  const easy = qs.filter((q) => q.easy);
  return easy.some(useful) ? easy : qs;
}

const byValue = (a: Question, b: Question) =>
  b.value - a.value || a.left.localeCompare(b.left) || a.right.localeCompare(b.right);

/**
 * Templated opening questions that calibrate distance against program quality:
 * for each (farther band, closer band) template, the open question where the
 * farther pair is better for someone and the model is least sure. Plus one
 * question that trades one partner's program against the other's at the same distance.
 */
export function calibrationQuestions(list: RankedList, posterior: Posterior, opts: QuestionOptions = {}): Question[] {
  const ctx = makeCtx(list, posterior, opts.comparisons ?? [], opts.skip, opts.easy);
  const g = ctx.g;
  const templates: Array<[Band, Band] | 'partners'> = [
    ['apart', 'together'],
    ['drivable', 'together'],
    ['commutable', 'together'],
    ['apart', 'commutable'],
    'partners',
    ['apart', 'drivable'],
  ];
  // Calibrate near the top of the list, where it matters: search the top 30 positions
  // first and widen only if a template finds nothing there.
  const all = candidatePairs(list, ctx, Math.max(opts.window ?? listWindow(ctx.g), 40)).filter(
    ([u, v]) => !ctx.easy || isEasyComparison(g.pairs[u], g.pairs[v]),
  );
  const pools = CALIBRATION_SEARCH_DEPTHS.map((depth) =>
    all.filter(([u, v]) => ctx.position[u] < depth && ctx.position[v] < depth),
  );
  const used = new Set<number>();
  const out: Question[] = [];
  const fitsTemplate = (t: (typeof templates)[number], u: number, v: number) => {
    const pu = g.pairs[u];
    const pv = g.pairs[v];
    if (t === 'partners') {
      return (
        pu.band === pv.band &&
        pu.band !== 'no_match' &&
        Math.sign(pu.rank[0] - pv.rank[0]) * Math.sign(pu.rank[1] - pv.rank[1]) < 0
      );
    }
    const [far, near] = t;
    const [f, n] =
      pu.band === far && pv.band === near ? [pu, pv] : pv.band === far && pu.band === near ? [pv, pu] : [null, null];
    return !!f && !!n && (f.rank[0] < n.rank[0] || f.rank[1] < n.rank[1]);
  };
  for (const t of templates) {
    if (out.length >= CALIBRATION_QUESTIONS) break;
    for (const pool of pools) {
      let best: Question | null = null;
      let bestU = -1;
      let bestV = -1;
      for (const [u, v] of pool) {
        if (used.has(u) || used.has(v) || !fitsTemplate(t, u, v)) continue;
        const q = evaluate(ctx, u, v, 'calibration');
        // Most uncertain wins; ties go to the question higher in the list (pool order).
        if (!best || q.uncertainty > best.uncertainty + 1e-9) {
          best = q;
          bestU = u;
          bestV = v;
        }
      }
      if (best) {
        out.push(best);
        used.add(bestU);
        used.add(bestV);
        break;
      }
    }
  }
  return out;
}

/**
 * The k most useful next questions. While fewer than CALIBRATION_QUESTIONS
 * answers count, unanswered calibration questions come first. Returns none when
 * nothing useful is left: every pair in the window is ordered by a rule or an answer,
 * moot, already asked, or near-certain (ASK_MIN_UNCERTAINTY).
 */
export function nextQuestions(list: RankedList, posterior: Posterior, k = 1, opts: QuestionOptions = {}): Question[] {
  const comparisons = opts.comparisons ?? [];
  const answered = effectiveComparisons(comparisons).counted.length;
  const out: Question[] = [];
  const seen = new Set<string>();
  if (answered < CALIBRATION_QUESTIONS) {
    for (const q of calibrationQuestions(list, posterior, opts).slice(0, CALIBRATION_QUESTIONS - answered)) {
      if (out.length >= k) break;
      out.push(q);
      seen.add(questionKey(q.left, q.right));
    }
  }
  if (out.length >= k) return out;

  const ctx = makeCtx(list, posterior, comparisons, opts.skip, opts.easy);
  const candidates = easyFirst(
    ctx,
    candidatePairs(list, ctx, opts.window ?? listWindow(ctx.g))
      .map(([u, v]) => evaluate(ctx, u, v, 'active'))
      .filter((q) => !seen.has(questionKey(q.left, q.right))),
  ).sort(byValue);
  // Nothing useful left: the model is near-certain of every question still open.
  if (!candidates.some(useful)) return out;
  for (const q of candidates) {
    if (out.length >= k) break;
    out.push(q);
  }
  return out;
}

/** Every open question (unordered by the hard graph, within the window, not yet asked). Used for baselines. */
export function allOpenQuestions(list: RankedList, posterior: Posterior, opts: QuestionOptions = {}): Question[] {
  const ctx = makeCtx(list, posterior, opts.comparisons ?? [], opts.skip, opts.easy);
  return easyFirst(
    ctx,
    candidatePairs(list, ctx, opts.window ?? listWindow(ctx.g)).map(([u, v]) => evaluate(ctx, u, v, 'active')),
  );
}

// ---------------------------------------------------------------------------
// Stopping

export interface LearningStatus {
  /**
   * Fraction of neighbouring rows in the top of the list whose order is settled: by a hard
   * rule, by an answer, because it can't matter (moot), or because the model is
   * ≥ STOP_ORDER_CONFIDENCE sure of it. Shown as "list confidence".
   */
  confidence: number;
  answered: number;
  /**
   * True when the list is settled enough to stop (confidence ≥ STOP_ADJACENT_FRACTION).
   * It never comes from the number of answers, and the couple may keep answering.
   */
  done: boolean;
}

export function learningStatus(
  list: RankedList,
  posterior: Posterior,
  comparisons: Comparison[] = [],
  /** How many rows from the top to look at. */
  stopTop = STOP_TOP,
): LearningStatus {
  const g = list.graph;
  const closure = hardClosure(g);
  const m = posteriorMoments(posterior);
  const top = Math.min(stopTop, list.order.length);
  const diff = new Float64Array(posterior.layout?.dim ?? THETA_DIM);
  const orderSure = (u: number, v: number) => {
    const fu = pairFeatures(g.pairs[u], g.settings, posterior.layout);
    const fv = pairFeatures(g.pairs[v], g.settings, posterior.layout);
    for (let d = 0; d < diff.length; d++) diff[d] = fu.phi[d] - fv.phi[d];
    const { mean, variance } = linearMoments(m, diff, fu.bonus - fv.bonus);
    return orderConfidence(mean, variance);
  };
  // A swapped pair counts as above x when it is earlier in the list and the model is sure of it.
  const adjacentSure = (c: number, x: number) =>
    (list.position.get(g.pairs[c].id) ?? Infinity) < (list.position.get(g.pairs[x].id) ?? Infinity) &&
    orderSure(c, x) >= MOOT_CONFIDENCE;
  // An answered question is settled even when no rule orders it (Too Close to Call, or an
  // answer set aside in Conflicts): it won't be asked again, so it must not hold "done" back.
  const counted = effectiveComparisons(comparisons).counted;
  const answeredKeys = new Set(counted.map((c) => questionKey(c.left, c.right)));
  let sure = 0;
  let total = 0;
  for (let i = 0; i + 1 < top; i++) {
    const u = g.index.get(list.order[i])!;
    const v = g.index.get(list.order[i + 1])!;
    total++;
    if (
      mustRankAbove(closure, u, v) ||
      answeredKeys.has(questionKey(list.order[i], list.order[i + 1])) ||
      isMootComparison(g, u, v, (c, x) => mustRankAbove(closure, c, x) || adjacentSure(c, x))
    ) {
      sure++;
      continue;
    }
    if (orderSure(u, v) >= STOP_ORDER_CONFIDENCE) sure++;
  }
  const confidence = total ? sure / total : 1;
  return { confidence, answered: counted.length, done: confidence >= STOP_ADJACENT_FRACTION };
}

/** The pin to save when the couple answers with "I'm certain" on. */
export function certainAnswerPin(c: Comparison): Pin | null {
  if (c.winner === 'tie') return null;
  const [higher, lower] = c.winner === 'left' ? [c.left, c.right] : [c.right, c.left];
  return { higher, lower, source: 'comparison', comparisonId: c.id };
}
