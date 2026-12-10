/**
 * Speed at realistic and large list sizes: a full rebuild (candidates → graph → fit →
 * scores → conflicts → list) and choosing the next question, with 0 and 40 answers.
 *
 *   pnpm --filter @pairwise/engine exec tsx src/bench/scale.ts
 */
import { runEngine, type Comparison } from '../index';
import { nextQuestions } from '../questions';
import { learningStatus } from '../stopping';
import { simulatedInput } from './simulate';

const time = <T>(f: () => T): [T, number] => {
  const t0 = performance.now();
  const r = f();
  return [r, performance.now() - t0];
};

console.log('programs/partner  pairs   rebuild(0 ans)  rebuild(40 ans)  next question  status');
for (const n of [10, 15, 25, 40, 60, 80]) {
  const input = simulatedInput(7, n);
  const [r0, t0] = time(() => runEngine(input));
  // 40 answers taken from the engine's own picks, answered by "prefer the higher one".
  const comparisons: Comparison[] = [];
  for (let q = 0; q < 40; q++) {
    const pick = nextQuestions(runEngine({ ...input, comparisons }).list, r0.posterior, 1, { comparisons })[0];
    if (!pick) break;
    comparisons.push({
      id: `q${q}`,
      left: pick.left,
      right: pick.right,
      winner: (q % 3 ? 'left' : 'right') as 'left' | 'right',
      seq: q,
    });
    if (n >= 60 && q >= 10) break; // keep the big cases quick
  }
  const answered = { ...input, comparisons };
  const [r1, t1] = time(() => runEngine(answered));
  const [, tq] = time(() => nextQuestions(r1.list, r1.posterior, 1, { comparisons }));
  const [, ts] = time(() => learningStatus(r1.list, r1.posterior, comparisons));
  console.log(
    `${String(n).padStart(16)}  ${String(r0.pairs.length).padStart(5)}  ${t0.toFixed(0).padStart(12)} ms  ${t1.toFixed(0).padStart(12)} ms (${comparisons.length})  ${tq.toFixed(0).padStart(9)} ms  ${ts.toFixed(0).padStart(5)} ms`,
  );
}
