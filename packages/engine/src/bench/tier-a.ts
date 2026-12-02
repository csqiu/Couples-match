/**
 * Tier A rule benchmark (DECISIONS.md #126 did the same for the Tier C rule): the same hidden
 * couples, run with the engine's Tier A rule hard, strong and off, against couples who never
 * drop Tier A to be together and couples who sometimes do.
 *
 *   pnpm --filter @pairwise/engine bench:tier-a [--couples 12] [--questions 40] [--noise 0.1]
 *
 * - "Never drop A": the true order has the hard Tier A rule (input.settings, as the main bench).
 * - "Sometimes drop A": no Tier A rule in the true order; the bare score decides, and it puts
 *   Tier B (or C) nearer over Tier A apart for some programs.
 * - "Often drop A": same, with the A–B gap halved and the apart penalty step ×1.5.
 */
import type { TierARuleMode } from '../types';
import { type HiddenShift, hiddenParams, simulateCouple, simulatedInput, tierAViolations } from './simulate';

const args = process.argv.slice(2);
const flag = (name: string, dflt: number) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? Number(args[i + 1]) : dflt;
};
const couples = flag('couples', 12);
const questions = flag('questions', 40);
const noise = flag('noise', 0.1);

interface Truth {
  label: string;
  rule: TierARuleMode;
  shift: HiddenShift;
  tierA?: number;
}
const truths: Truth[] = [
  { label: 'Never drop A to be together', rule: 'hard', shift: {} },
  { label: 'Sometimes drop A (prior as is)', rule: 'off', shift: {} },
  { label: 'Often drop A (A–B gap ×0.5, apart ×1.5)', rule: 'off', shift: { abGap: 0.5, apart: 1.5 } },
  { label: '1 Tier A program each: never drop A', rule: 'hard', shift: {}, tierA: 1 },
  { label: '1 Tier A program each: sometimes drop A', rule: 'off', shift: {}, tierA: 1 },
];
const modes: TierARuleMode[] = ['hard', 'strong', 'off'];

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const f3 = (x: number) => x.toFixed(3);
const t0 = performance.now();

console.log('How often the hidden couple\'s bare score breaks the hard Tier A rule');
for (const t of truths) {
  if (t.rule === 'hard') continue;
  let ruled = 0, violated = 0, ruledRel = 0, violatedRel = 0, couplesHit = 0;
  for (let seed = 1; seed <= couples; seed++) {
    const v = tierAViolations(simulatedInput(seed, 15, {}, { tierA: t.tierA }), hiddenParams(seed, undefined, t.shift));
    ruled += v.ruled;
    violated += v.violated;
    ruledRel += v.ruledRelevant;
    violatedRel += v.violatedRelevant;
    if (v.violatedRelevant) couplesHit++;
  }
  console.log(
    `  ${t.label}: ${((100 * violated) / ruled).toFixed(1)}% of rule orderings, ` +
      `${((100 * violatedRel) / ruledRel).toFixed(1)}% of those that can change the match (top 100); ` +
      `${couplesHit}/${couples} couples affected`,
  );
}

console.log(`\nτ after ${questions} answers, ${Math.round(noise * 100)}% noise, ${couples} couples: relevant mean (min) · plain mean`);
console.log(`| Couple's real preferences | ${modes.map((m) => `Rule ${m}`).join(' | ')} |`);
console.log(`|---|${modes.map(() => '---').join('|')}|`);
for (const t of truths) {
  const cells: string[] = [];
  for (const mode of modes) {
    const rel: number[] = [];
    const plain: number[] = [];
    for (let seed = 1; seed <= couples; seed++) {
      const input = simulatedInput(seed, 15, { tierARule: [t.rule, t.rule] }, { tierA: t.tierA });
      const truth = hiddenParams(seed, undefined, t.shift);
      const r = simulateCouple(input, truth, { strategy: 'active', questions, noise, engineSettings: { tierARule: [mode, mode] } });
      rel.push(r.relevantAfter);
      plain.push(r.tauAfter);
    }
    cells.push(`${f3(mean(rel))} (${f3(Math.min(...rel))}) · ${f3(mean(plain))}`);
  }
  console.log(`| ${t.label} | ${cells.join(' | ')} |`);
}
console.log(`\n(${((performance.now() - t0) / 1000).toFixed(1)} s)`);
