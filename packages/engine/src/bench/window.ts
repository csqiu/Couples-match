/**
 * Question-choice benchmark (DECISIONS.md #165): how the learner does with easy
 * comparisons first or every comparison, with a fixed or a scaled question window, at
 * several list sizes, how many answers "done" takes and how right the list is at that moment
 * ("done: rel tau"). Stopping rules are compared in src/bench/stopping.ts.
 *
 *   pnpm --filter @pairwise/engine exec tsx src/bench/window.ts
 *     [--programs 15,25,40] [--windows 20,30,scaled] [--questions 80] [--couples 12]
 *     [--checkpoints 40,60,80] [--noise 0.1] [--truth even|uneven] [--easy first|only|off]
 *
 * --easy: which comparisons to ask (QuestionOptions.easy). 'off' is the engine before #165.
 * --windows scaled: max(20, 1.5 × programs per partner), which was tried and not adopted.
 * "list" columns are over the top 300 rows instead of the top 100.
 *
 * Prints one line per (programs, window, strategy, checkpoint) as tab-separated values.
 */
import type { EasyMode } from '../questions';
import { hiddenParams, simulateCouple, simulatedInput, simulatedLayout } from './simulate';

const args = process.argv.slice(2);
const opt = (name: string, dflt: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : dflt;
};
const sizes = opt('programs', '15,25,40').split(',').map(Number);
const windows = opt('windows', '20,30,scaled').split(',');
const questions = Number(opt('questions', '80'));
const couples = Number(opt('couples', '12'));
const noise = Number(opt('noise', '0.1'));
const easy = opt('easy', 'first') as EasyMode;
/** The scaled window that was tried: 1.5 × the longer list, never below 20. */
const scaledWindow = (n: number) => Math.max(20, Math.round(1.5 * n));
const unevenTruth = opt('truth', 'even') === 'uneven';
const CHECKPOINTS = opt('checkpoints', '40,60,80')
  .split(',')
  .map(Number)
  .filter((q) => q <= questions);

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const f = (x: number) => x.toFixed(3);

console.log(
  [
    'programs',
    'window',
    'answers',
    'tau',
    'tau min',
    'rel tau',
    'rel min',
    'random tau',
    'random rel',
    'active>random',
    'done: couples',
    'done: median answers',
    'done: max',
    'done: rel tau',
    'done: rel tau min',
    'pick ms',
    'list rel tau',
    'list rel min',
    'random list rel',
    'pool at start',
    'ran out of questions',
    'hard answers (mean)',
  ].join('\t'),
);
for (const n of sizes) {
  for (const w of windows) {
    const window = w === 'scaled' ? scaledWindow(n) : Number(w);
    const label = (w === 'scaled' ? `scaled (${scaledWindow(n)})` : `fixed ${w}`) + `, easy ${easy}`;
    const active = [];
    const random = [];
    for (let seed = 1; seed <= couples; seed++) {
      const input = simulatedInput(seed, n);
      const truth = hiddenParams(seed, unevenTruth ? simulatedLayout(input) : undefined);
      active.push(simulateCouple(input, truth, { strategy: 'active', questions, window, noise, easy }));
      random.push(simulateCouple(input, truth, { strategy: 'random', questions, window, noise, easy }));
    }
    const done = active.map((a) => a.doneAt).filter((d): d is number => d !== null);
    const doneTau = active.map((a) => a.relevantAtDone).filter((d): d is number => d !== null);
    for (const q of CHECKPOINTS) {
      const at = (xs: number[]) => xs[Math.min(q, xs.length - 1)];
      const tau = active.map((a) => at(a.tauByQuestion));
      const rel = active.map((a) => at(a.relevantByQuestion));
      const rTau = random.map((r) => at(r.tauByQuestion));
      const rRel = random.map((r) => at(r.relevantByQuestion));
      console.log(
        [
          n,
          label,
          q,
          f(mean(tau)),
          f(Math.min(...tau)),
          f(mean(rel)),
          f(Math.min(...rel)),
          f(mean(rTau)),
          f(mean(rRel)),
          `${rel.filter((x, i) => x > rRel[i]).length}/${couples}`,
          `${done.length}/${couples}`,
          done.length ? median(done) : '-',
          done.length ? Math.max(...done) : '-',
          doneTau.length ? f(mean(doneTau)) : '-',
          doneTau.length ? f(Math.min(...doneTau)) : '-',
          mean(active.map((a) => a.pickMs)).toFixed(1),
          f(mean(active.map((a) => at(a.listRelevantByQuestion)))),
          f(Math.min(...active.map((a) => at(a.listRelevantByQuestion)))),
          f(mean(random.map((r) => at(r.listRelevantByQuestion)))),
          Math.round(mean(active.map((a) => a.poolSize))),
          `${active.filter((a) => a.answered < questions).length}/${couples}`,
          mean(active.map((a) => a.hardAnswers)).toFixed(1),
        ].join('\t'),
      );
    }
  }
}
