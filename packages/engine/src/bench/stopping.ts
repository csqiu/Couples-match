/**
 * Stopping benchmark (DECISIONS.md #173): for several candidate "done" rules, how many
 * answers each takes and how right the list is when it fires.
 *
 *   pnpm --filter @pairwise/engine exec tsx src/bench/stopping.ts
 *     [--programs 15,25,40] [--couples 24] [--from 1] [--questions 120] [--noise 0.1]
 *     [--dump file.json] [--load a.json,b.json]
 *
 * Every simulated couple is run once; all rules are read off the same run, from the
 * numbers stoppingStats gives before each question. --dump saves those numbers and
 * --load reads them back (several files are pooled), to try a rule without a new run.
 *
 * Prints one line per (programs, rule) as tab-separated values. "rel tau at done" is
 * relevant τ over the top 100 at the answer where the rule first says "done". "stays
 * done" is the share of later answers at which it still says so.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { STOP_EXPECTED_TAU, STOP_TOP } from '../defaults';
import { QUESTION_WINDOW } from '../defaults';
import { stoppingStats, type StoppingStats } from '../stopping';
import { hiddenParams, simulateCouple, simulatedInput } from './simulate';

const args = process.argv.slice(2);
const opt = (name: string, dflt: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : dflt;
};
const sizes = opt('programs', '15,25,40').split(',').map(Number);
const couples = Number(opt('couples', '24'));
const from = Number(opt('from', '1'));
const questions = Number(opt('questions', '120'));
const noise = Number(opt('noise', '0.1'));
const dump = opt('dump', '');
const load = opt('load', '');

/** The engine's view before one question, and how right the list really was. */
interface Step {
  /** Neighbouring rows in the top 100. */
  w1: StoppingStats;
  /** Rows at most QUESTION_WINDOW apart. */
  w20: StoppingStats;
  /** Every two rows in the top 100. */
  all: StoppingStats;
  /** True relevant τ over the top 100. */
  rel: number;
}
type Runs = Record<string, Step[][]>;

const settledShare = (s: StoppingStats) => (s.pairs ? (s.ruled + s.answered + s.moot + s.openSure) / s.pairs : 1);
const openSureShare = (s: StoppingStats) => (s.open ? s.openSure / s.open : 1);

const RULES: Array<[string, (s: Step) => boolean]> = [
  ['neighbours settled >= 0.9 (#165)', (s) => settledShare(s.w1) >= 0.9],
  ['open neighbours sure >= 0.8', (s) => openSureShare(s.w1) >= 0.8],
  ['open pairs within 20 rows sure >= 0.8', (s) => openSureShare(s.w20) >= 0.8],
  ['useful questions left <= 25', (s) => s.w20.useful <= 25],
  ['useful questions left <= 50', (s) => s.w20.useful <= 50],
  ['expected tau within 20 rows >= 0.95', (s) => s.w20.expectedTau >= 0.95],
  ['expected tau within 20 rows >= 0.97', (s) => s.w20.expectedTau >= 0.97],
  ...[0.97, 0.98, 0.985, 0.99].map((t): [string, (s: Step) => boolean] => [
    `expected tau, top 100 >= ${t}${t === STOP_EXPECTED_TAU ? ' (now)' : ''}`,
    (s) => s.all.expectedTau >= t,
  ]),
];

function simulate(): Runs {
  const runs: Runs = {};
  for (const n of sizes) {
    runs[n] = [];
    for (let seed = from; seed < from + couples; seed++) {
      const input = simulatedInput(seed, n);
      const steps: Omit<Step, 'rel'>[] = [];
      const r = simulateCouple(input, hiddenParams(seed), {
        strategy: 'active',
        questions,
        noise,
        observe: ({ list, posterior, comparisons }) =>
          steps.push({
            w1: stoppingStats(list, posterior, comparisons, STOP_TOP, 1),
            w20: stoppingStats(list, posterior, comparisons, STOP_TOP, QUESTION_WINDOW),
            all: stoppingStats(list, posterior, comparisons, STOP_TOP, STOP_TOP),
          }),
      });
      runs[n].push(steps.map((s, q) => ({ ...s, rel: r.relevantByQuestion[q] })));
    }
  }
  return runs;
}

function loadRuns(files: string[]): Runs {
  const runs: Runs = {};
  for (const file of files) {
    const part = JSON.parse(readFileSync(file, 'utf8')) as Runs;
    for (const [n, cs] of Object.entries(part)) (runs[n] ??= []).push(...cs);
  }
  return runs;
}

const runs = load ? loadRuns(load.split(',')) : simulate();
if (dump) writeFileSync(dump, JSON.stringify(runs));

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const f = (x: number) => x.toFixed(3);

console.log(
  [
    'programs',
    'rule',
    'done: couples',
    'median answers',
    'max',
    'rel tau at done',
    'lowest',
    'below 0.95',
    'stays done',
    'not done: rel tau at the end',
  ].join('\t'),
);
for (const n of Object.keys(runs).sort((a, b) => Number(a) - Number(b))) {
  for (const [name, rule] of RULES) {
    const at: number[] = [];
    const tau: number[] = [];
    const stays: number[] = [];
    const notDone: number[] = [];
    for (const steps of runs[n]) {
      const d = steps.findIndex(rule);
      if (d < 0) {
        notDone.push(steps[steps.length - 1].rel);
        continue;
      }
      at.push(d);
      tau.push(steps[d].rel);
      const later = steps.slice(d + 1);
      if (later.length) stays.push(later.filter(rule).length / later.length);
    }
    console.log(
      [
        n,
        name,
        `${at.length}/${runs[n].length}`,
        at.length ? median(at) : '-',
        at.length ? Math.max(...at) : '-',
        tau.length ? f(mean(tau)) : '-',
        tau.length ? f(Math.min(...tau)) : '-',
        tau.filter((t) => t < 0.95).length,
        stays.length ? mean(stays).toFixed(2) : '-',
        notDone.length ? f(mean(notDone)) : '-',
      ].join('\t'),
    );
  }
}
