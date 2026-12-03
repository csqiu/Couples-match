/**
 * Tiers benchmark (DECISIONS.md #126, #151): what the engine gets out of tiers, when they are
 * marked well, marked carelessly, or not marked at all, against the same hidden couples.
 *
 *   pnpm --filter @pairwise/engine bench:tiers [--couples 12] [--questions 40] [--noise 0.1]
 *
 * Hidden couples:
 * - "Never drop A": the true order has the old hard Tier A rule (the engine no longer does).
 * - "Sometimes drop A": the bare score decides; it puts Tier B (or C) nearer over Tier A apart
 *   for some programs.
 * - "Often drop A": same, with the A–B gap halved and the apart penalty step ×1.5.
 */
import { type HiddenShift, type TierRelabel, hiddenParams, noTiers, simulateCouple, simulatedInput, sloppyTiers, tierAViolations } from './simulate';
import type { EngineInput } from '../types';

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
  followsTierA: boolean;
  shift: HiddenShift;
  tierA?: number;
}
const truths: Truth[] = [
  { label: 'Never drop A to be together', followsTierA: true, shift: {} },
  { label: 'Sometimes drop A', followsTierA: false, shift: {} },
  { label: 'Often drop A (A–B gap ×0.5, apart ×1.5)', followsTierA: false, shift: { abGap: 0.5, apart: 1.5 } },
  { label: '1 Tier A program each: never drop A', followsTierA: true, shift: {}, tierA: 1 },
  { label: '1 Tier A program each: sometimes drop A', followsTierA: false, shift: {}, tierA: 1 },
];
const engines: Array<{ label: string; tiers: (input: EngineInput) => TierRelabel | undefined }> = [
  { label: 'Correct tiers', tiers: () => undefined },
  { label: 'Sloppy tiers', tiers: sloppyTiers },
  { label: 'No tiers', tiers: () => noTiers },
];

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const f3 = (x: number) => x.toFixed(3);
const t0 = performance.now();

console.log("How often the hidden couple's bare score breaks the old hard Tier A rule");
for (const t of truths) {
  if (t.followsTierA) continue;
  let ruled = 0, violated = 0, ruledRel = 0, violatedRel = 0, hit = 0;
  for (let seed = 1; seed <= couples; seed++) {
    const v = tierAViolations(simulatedInput(seed, 15, {}, { tierA: t.tierA }), hiddenParams(seed, undefined, t.shift));
    ruled += v.ruled;
    violated += v.violated;
    ruledRel += v.ruledRelevant;
    violatedRel += v.violatedRelevant;
    if (v.violatedRelevant) hit++;
  }
  console.log(
    `  ${t.label}: ${((100 * violated) / ruled).toFixed(1)}% of rule orderings, ` +
      `${((100 * violatedRel) / ruledRel).toFixed(1)}% of those that can change the match (top 100); ${hit}/${couples} couples`,
  );
}

console.log(`\nτ after ${questions} answers, ${Math.round(noise * 100)}% noise, ${couples} couples: relevant mean (min) · plain mean`);
console.log(`| Couple's real preferences | ${engines.map((e) => e.label).join(' | ')} |`);
console.log(`|---|${engines.map(() => '---').join('|')}|`);
for (const t of truths) {
  const cells: string[] = [];
  for (const e of engines) {
    const rel: number[] = [];
    const plain: number[] = [];
    for (let seed = 1; seed <= couples; seed++) {
      const input = simulatedInput(seed, 15, {}, { tierA: t.tierA });
      const r = simulateCouple(input, hiddenParams(seed, undefined, t.shift), {
        strategy: 'active',
        questions,
        noise,
        trueTierARule: t.followsTierA,
        engineTiers: e.tiers(input),
      });
      rel.push(r.relevantAfter);
      plain.push(r.tauAfter);
    }
    cells.push(`${f3(mean(rel))} (${f3(Math.min(...rel))}) · ${f3(mean(plain))}`);
  }
  console.log(`| ${t.label} | ${cells.join(' | ')} |`);
}
console.log(`\n(${((performance.now() - t0) / 1000).toFixed(1)} s)`);
