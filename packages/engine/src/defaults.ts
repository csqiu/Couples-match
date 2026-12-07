/**
 * Every distance, tier and model default lives here (spec: "one defaults.ts").
 */
import type { CoupleSettings, DistanceBands, ModelParams } from './types';
import { NRMP_RULES } from './rules';

/** Bumped whenever a change could reorder a saved list. Stored with each version. */
export const ENGINE_VERSION = '0.4.0';

export const DEFAULT_DISTANCE_BANDS: DistanceBands = {
  togetherMi: 30,
  commutableMi: 75,
  drivableMi: 250,
};

/** Model defaults before any answers (Section 5.3). These are also the prior means. */
export const DEFAULT_PARAMS: ModelParams = {
  // Tier B sits well above Tier C: the bottom of B is worth about as much as the top of C plus
  // being apart (pen.apart), so dropping to C to be together happens only at the edges
  // ("in a few instances") (DECISIONS.md #125–126).
  base: [
    { A: 1.4, B: 1.0, C: 0.3 },
    { A: 1.4, B: 1.0, C: 0.3 },
  ],
  s: [0.2, 0.2],
  pen: { commutable: 0.1, drivable: 0.3, apart: 0.6 },
  vNM: -0.8,
};

/** Score bonus used when the Tier A rule is in "strong" (soft) mode. */
export const TIER_A_STRONG_BONUS = 4.0;

/** Bradley–Terry sharpness: P(left) = sigmoid(BT_BETA * (S_left - S_right)). */
export const BT_BETA = 6;

/** Number of parameter samples in the posterior (Section 5.3). */
export const PARTICLE_COUNT = 2000;
/** Metropolis steps per particle after each resample, and their step size in latent units. */
export const MH_STEPS = 3;
export const MH_STEP_SD = 0.35;

/**
 * Prior widths, on the latent scale (see learning.ts). Each multiplicative
 * parameter is log-normal around its default with these log-sds; `cLevel` is an
 * additive sd for the Tier C level.
 */
export const PRIOR_LOG_SD = {
  s: 0.5,
  cLevel: 0.3,
  gap: 0.7,
  pen: 0.8,
  nm: 0.4,
  /**
   * Log-sd of each gap between neighbouring programs within a tier. The gaps are
   * i.i.d. around equal spacing, so on average a program sits where even spacing puts
   * it, but the model can learn that #1 is far ahead of #2 while #5 to #10 are close.
   */
  spacing: 0.8,
};

/**
 * Active learning (Section 5.6). Questions are looked for among pairs at most
 * questionWindow(n, m) list positions apart, where n and m are the number of acceptable
 * programs on each partner's list. A one-step trade-off (one partner up a program, the
 * other down one) sits about n or m rows apart, so the window grows with the lists and
 * never goes below QUESTION_WINDOW_MIN (DECISIONS.md #163).
 */
export const QUESTION_WINDOW_MIN = 20;
export const QUESTION_WINDOW_PER_PROGRAM = 1.5;
export function questionWindow(n: number, m: number): number {
  return Math.max(QUESTION_WINDOW_MIN, Math.round(QUESTION_WINDOW_PER_PROGRAM * Math.max(n, m)));
}
export const CALIBRATION_QUESTIONS = 5;
/** Calibration questions are looked for among the top N list positions, widening in these steps. */
export const CALIBRATION_SEARCH_DEPTHS = [30, 60, 100];
export const TRADEOFF_BOOST = 1.5;
/** Boost for a question where one pair gives one partner Tier A and the other pair the other partner: the Tier A rules leave these to the couple. */
export const TIER_CLASH_BOOST = 1.5;
/** Positions beyond this count less toward a question's impact. */
export const IMPACT_FOCUS_TOP = 100;
export const IMPACT_TAIL_WEIGHT = 0.25;
/**
 * Stopping (DECISIONS.md #163): "done" when at least STOP_ADJACENT_FRACTION of neighbouring
 * rows in the top STOP_TOP are settled. A row is settled by a hard rule, an answer, being
 * moot, or the model being STOP_ORDER_CONFIDENCE sure of its order. There is no cap on
 * the number of answers.
 */
export const STOP_ORDER_CONFIDENCE = 0.95;
export const STOP_ADJACENT_FRACTION = 0.9;
export const STOP_TOP = 100;
/**
 * When the model is at least STOP_ORDER_CONFIDENCE sure of every question left, there is
 * nothing useful to ask and no question is offered. In terms of a question's
 * `uncertainty` (1 − |2p − 1|), that is at most this.
 */
export const ASK_MIN_UNCERTAINTY = 2 * (1 - STOP_ORDER_CONFIDENCE);
/**
 * A comparison between two pairs is moot when a pair from their "box" (see mootWitnesses
 * in equivalence.ts) sits above both: whenever both are reachable in the Match, that pair
 * is too, so their order never decides the outcome. "Above" means a hard rule, or the
 * current list with at least this much model confidence. See DECISIONS.md.
 */
export const MOOT_CONFIDENCE = 0.9;

/** An answer is "surprising" when the model predicts the opposite with at least this probability. */
export const SURPRISE_THRESHOLD = 0.85;

export const DEFAULT_SETTINGS: CoupleSettings = {
  matchType: 'main',
  distanceBands: DEFAULT_DISTANCE_BANDS,
  tierARule: ['hard', 'hard'],
  noMatchAtBottom: true,
  balance: 1.0,
  listLength: NRMP_RULES.maxRanksPerPartner,
  answerMode: 'together',
};

/** Warn when trimming this many pairs or fewer would drop the list into a cheaper fee tier. */
export const FEE_TIER_WARNING_MARGIN = 5;

export function withDefaults(partial: Partial<CoupleSettings> = {}): CoupleSettings {
  return {
    ...DEFAULT_SETTINGS,
    ...partial,
    distanceBands: { ...DEFAULT_DISTANCE_BANDS, ...(partial.distanceBands ?? {}) },
  };
}
