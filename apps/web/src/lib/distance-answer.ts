/**
 * "How much does being together matter to you?" (DECISIONS #177): the five answers, and
 * what one partner may see of the other's. The engine's side is `distanceStart` in
 * packages/db/src/engine-input.ts.
 */
import { DISTANCE_LEVELS_FAR_APART } from '@pairwise/db';
import type { DistanceLevel } from '@pairwise/engine';

export const DISTANCE_QUESTION = 'How much does being together matter to you?';

/** Each one names what you'd give up, which is what the engine needs to know. */
export const DISTANCE_OPTIONS: Array<{ level: DistanceLevel; title: string; body?: string }> = [
  { level: 1, title: 'My program comes first.', body: 'I’d take my best program, wherever my partner is.' },
  { level: 2, title: 'I’d drop a few spots to be together.', body: 'About a quarter of the way down my list.' },
  { level: 3, title: 'I’d drop about halfway down my list to be together.' },
  { level: 4, title: 'I’d take almost any program on my list to be together.' },
  {
    level: 5,
    title: 'Being together comes before everything.',
    body: 'Our last choices together would go above our first choices apart.',
  },
];

export const distanceTitle = (level: DistanceLevel) => DISTANCE_OPTIONS.find((o) => o.level === level)!.title;

export interface DistanceAnswers {
  mine: DistanceLevel | null;
  partnerAnswered: boolean;
  /** Only once both have answered. */
  partner: DistanceLevel | null;
  /** Both answered, far enough apart that the engine asks about distance first. */
  farApart: boolean;
}

/** What I may see: my partner's answer stays hidden until mine is in too. */
export function distanceAnswers(
  couple: { distance_answer_a?: number | null; distance_answer_b?: number | null },
  role: 'a' | 'b' | null,
): DistanceAnswers {
  const [a, b] = [couple.distance_answer_a ?? null, couple.distance_answer_b ?? null] as Array<DistanceLevel | null>;
  const [mine, theirs] = role === 'b' ? [b, a] : [a, b];
  return {
    mine,
    partnerAnswered: theirs !== null,
    partner: mine === null ? null : theirs,
    farApart: mine !== null && theirs !== null && Math.abs(mine - theirs) >= DISTANCE_LEVELS_FAR_APART,
  };
}
