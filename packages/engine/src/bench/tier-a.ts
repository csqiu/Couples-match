/**
 * Tier A rule benchmark (DECISIONS.md #166): how the list does when the couple does or
 * doesn't really follow the Tier A rule, with the engine's rule hard and never tested
 * (before), strong, off, or hard and tested by probe questions (now).
 *
 *   pnpm --filter @pairwise/engine exec tsx src/bench/tier-a.ts
 *     [--programs 15,25] [--questions 40] [--couples 12]
 *
 * The couple answers from their true scores and their own hard rules.
 * Relevant τ over the true top 100. Tab-separated output.
 */
import type { TierARuleMode } from '../types';
import { tierATest } from '../tier-a';
import { hiddenParams, simulateCouple, simulatedInput } from './simulate';

const args = process.argv.slice(2);
const opt = (name: string, dflt: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : dflt;
};
const sizes = opt('programs', '15,25').split(',').map(Number);
const questions = Number(opt('questions', '40'));
const couples = Number(opt('couples', '12'));
tierATest.dropAfter = Number(opt('drop-after', '1'));
const only = opt('only', '');
const CHECKPOINTS = [10, 20, 40].filter((q) => q <= questions);

const both = (m: TierARuleMode): [TierARuleMode, TierARuleMode] => [m, m];
const TRUTHS: Array<[string, TierARuleMode]> = [
  ['follows the rule', 'hard'],
  ["doesn't follow it", 'off'],
];
const ENGINES: Array<[string, TierARuleMode, boolean]> = [
  ['hard, never tested', 'hard', false],
  ['strong', 'strong', false],
  ['off', 'off', false],
  ['hard, probed', 'hard', true],
];

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const f = (x: number) => x.toFixed(3);
console.log(
  [
    'programs',
    'couple',
    'engine rule',
    'answers',
    'rel tau',
    'rel min',
    'tau',
    'probes asked (mean)',
    'rules dropped',
  ].join('\t'),
);
for (const n of sizes) {
  for (const [truthName, truthRule] of TRUTHS) {
    for (const [engineName, engineRule, tierAProbes] of ENGINES) {
      if (only && engineName !== only) continue;
      const runs = [];
      for (let seed = 1; seed <= couples; seed++) {
        const input = simulatedInput(seed, n, { tierARule: both(truthRule) });
        runs.push(
          simulateCouple(input, hiddenParams(seed), {
            strategy: 'active',
            questions,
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
            mean(runs.map((r) => r.probesAsked)).toFixed(1),
            `${runs.reduce((a, r) => a + r.tierA.filter((t) => t === 'dropped').length, 0)}/${2 * couples}`,
          ].join('\t'),
        );
      }
    }
  }
}
