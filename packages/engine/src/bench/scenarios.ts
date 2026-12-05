/**
 * Scenario benchmark (prototype): do "If your partner is in <city>" rankings, filled in
 * before any "this or that", get simulated couples to their true list in fewer questions?
 *
 *   pnpm --filter @pairwise/engine bench:scenarios [--couples 12] [--questions 40]
 *     [--noise 0.1] [--rank-noise 1] [--selfish 0.5] [--truth even|uneven]
 *
 * Three arms per couple, all asking the engine's active questions:
 *   baseline  — no scenarios (today's app);
 *   scenarios — each partner ranks as the couple's true scores would (λ = 1);
 *   selfish   — each partner weighs distance differently alone (λ log-sd --selfish),
 *               but the engine still reads their scenarios as the couple's preference.
 */
import { hiddenParams, simulateCouple, simulatedInput, simulatedLayout, type SimulationResult } from './simulate';

const args = process.argv.slice(2);
const flag = (name: string, dflt: number) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? Number(args[i + 1]) : dflt;
};
const couples = flag('couples', 12);
const questions = flag('questions', 40);
const noise = flag('noise', 0.1);
const rankNoise = flag('rank-noise', 1);
const selfishSd = flag('selfish', 0.5);
const truthIdx = args.indexOf('--truth');
const uneven = truthIdx >= 0 && args[truthIdx + 1] === 'uneven';

const ARMS = ['baseline', 'scenarios', 'selfish'] as const;
type Arm = (typeof ARMS)[number];
const results: Record<Arm, SimulationResult[]> = { baseline: [], scenarios: [], selfish: [] };
const t0 = performance.now();

console.log(
  `truth: ${uneven ? 'uneven' : 'even'} spacing · answer noise ${noise} · ranking noise ×${rankNoise} · selfish log-sd ${selfishSd}\n`,
);
for (let seed = 1; seed <= couples; seed++) {
  const input = simulatedInput(seed);
  const truth = hiddenParams(seed, uneven ? simulatedLayout(input) : undefined);
  results.baseline.push(simulateCouple(input, truth, { strategy: 'active', questions, noise }));
  results.scenarios.push(simulateCouple(input, truth, { strategy: 'active', questions, noise, scenarios: { noise: rankNoise } }));
  results.selfish.push(
    simulateCouple(input, truth, { strategy: 'active', questions, noise, scenarios: { noise: rankNoise, selfishSd } }),
  );
  const s = results.scenarios[seed - 1].scenarios!;
  console.log(
    `couple ${String(seed).padStart(2)}: ${s.scenarios} scenarios, ${s.moves} drags, ${s.observations} observations · ` +
      ARMS.map((a) => `${a} ${results[a][seed - 1].relevantBefore.toFixed(3)}→${results[a][seed - 1].relevantAfter.toFixed(3)}`).join(', '),
  );
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const at = (arm: Arm, q: number, key: 'tau' | 'rel') =>
  mean(
    results[arm].map((r) => {
      const c = key === 'tau' ? r.tauByQuestion : r.relevantByQuestion;
      return c[Math.min(q, c.length - 1)];
    }),
  );
const qs = [0, 3, 5, 10, 15, 20, 30, 40].filter((q) => q <= questions);

for (const [key, label] of [
  ['rel', 'Kendall τ over the top 100, orderings that can change where the couple matches'],
  ['tau', 'Kendall τ over the top 100, every ordering'],
] as const) {
  console.log(`\n${label} (mean of ${couples} couples)`);
  console.log('  questions:  ' + qs.map((q) => String(q).padStart(7)).join(''));
  for (const arm of ARMS) console.log(`  ${arm.padEnd(10)}:  ` + qs.map((q) => at(arm, q, key).toFixed(3).padStart(7)).join(''));
}

// Fewest questions at which each arm reaches what the baseline gets with N questions.
console.log('\nQuestions needed to match the baseline (relevant τ, mean curve):');
for (const target of qs.filter((q) => q > 0)) {
  const goal = at('baseline', target, 'rel');
  const need = (arm: Arm) => {
    for (let q = 0; q <= questions; q++) if (at(arm, q, 'rel') >= goal - 1e-9) return q;
    return `not within ${questions}`;
  };
  console.log(`  baseline after ${String(target).padStart(2)} (${goal.toFixed(3)}): scenarios ${need('scenarios')}, selfish ${need('selfish')}`);
}

const stats = results.scenarios.map((r) => r.scenarios!);
console.log(
  `\nEffort per couple: ${mean(stats.map((s) => s.scenarios)).toFixed(1)} scenarios, ` +
    `${mean(stats.map((s) => s.moves)).toFixed(1)} drags in total, ${mean(stats.map((s) => s.observations)).toFixed(1)} observations`,
);
console.log(`\n(${((performance.now() - t0) / 1000).toFixed(1)} s)`);
