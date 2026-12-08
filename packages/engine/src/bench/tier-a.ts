/**
 * Tier A rule benchmark (prototype): how the list does when the couple does or doesn't
 * really follow the Tier A rule, with the engine's rule hard, strong, off, or tested by
 * two probe questions per partner first.
 *
 *   pnpm --filter @pairwise/engine exec tsx src/bench/tier-a.ts
 *     [--programs 15,25] [--questions 40] [--couples 12]
 *
 * The couple answers from their true list, so their own rules show in their answers.
 * Relevant τ over the true top 100. Tab-separated output.
 */
import type { TierARuleMode } from '../types';
import { hiddenParams, simulateCouple, simulatedInput, type SimulationOptions } from './simulate';

const args = process.argv.slice(2);
const opt = (name: string, dflt: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : dflt;
};
const sizes = opt('programs', '15,25').split(',').map(Number);
const questions = Number(opt('questions', '40'));
const couples = Number(opt('couples', '12'));
const CHECKPOINTS = [10, 20, 40].filter((q) => q <= questions);

const both = (m: TierARuleMode): [TierARuleMode, TierARuleMode] => [m, m];
const TRUTHS: Array<[string, TierARuleMode]> = [
  ['follows the rule', 'hard'],
  ["doesn't follow it", 'off'],
];
const ENGINES: Array<[string, TierARuleMode, SimulationOptions['tierAProbes']]> = [
  ['hard', 'hard', undefined],
  ['strong', 'strong', undefined],
  ['off', 'off', undefined],
  ['probe, off after 1 against', 'hard', 'any'],
  ['probe, off after 2 against', 'hard', 'both'],
];

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const f = (x: number) => x.toFixed(3);
console.log(
  ['programs', 'couple', 'engine rule', 'answers', 'rel tau', 'rel min', 'tau', 'rules turned off'].join('\t'),
);
for (const n of sizes) {
  for (const [truthName, truthRule] of TRUTHS) {
    for (const [engineName, engineRule, tierAProbes] of ENGINES) {
      const runs = [];
      for (let seed = 1; seed <= couples; seed++) {
        const input = simulatedInput(seed, n, { tierARule: both(truthRule) });
        runs.push(
          simulateCouple(input, hiddenParams(seed), {
            strategy: 'active',
            questions,
            answerBy: 'order',
            engineSettings: { tierARule: both(engineRule) },
            tierAProbes,
          }),
        );
      }
      for (const q of CHECKPOINTS) {
        const at = (xs: number[]) => xs[Math.min(q, xs.length - 1)];
        const rel = runs.map((r) => at(r.relevantByQuestion));
        console.log(
          [
            n,
            truthName,
            engineName,
            q,
            f(mean(rel)),
            f(Math.min(...rel)),
            f(mean(runs.map((r) => at(r.tauByQuestion)))),
            `${runs.reduce((a, r) => a + r.ruleTurnedOff.filter(Boolean).length, 0)}/${2 * couples}`,
          ].join('\t'),
        );
      }
    }
  }
}
