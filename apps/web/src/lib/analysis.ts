/**
 * Runs the engine for the comparison and conflict screens. Pure (no I/O), so it
 * can run in a Web Worker and in unit tests.
 */
import { buildEngineInput, type CoupleData, type StoredSettings } from '@pairwise/db';
import {
  buildConstraintGraph,
  effectiveComparisons,
  reasonsBetween,
  describeConflict,
  describeLink,
  isAtOdds,
  learningStatus,
  nextQuestions,
  questionKey,
  runEngine,
  type Comparison,
  type Conflict,
  type EdgeReason,
  type Link,
  type TierARuleStatus,
} from '@pairwise/engine';

import { linkSource, pairViewer, shortNamed, type LinkSource, type PairView, type ProgramSide } from './pair-view';

export { pairViewer };
export type { PairView, ProgramSide };

/** One "this pair above that one" statement in a conflict, with both pairs and where it comes from. */
export interface LinkView extends Link {
  text: string;
  fromPair: PairView | null;
  toPair: PairView | null;
  /** Each pair's place in the engine's order (1-based), for "#4"-style labels. */
  fromRank: number | null;
  toRank: number | null;
  source: LinkSource;
}

export interface QuestionView {
  left: PairView;
  right: PairView;
  /**
   * 'later': one the couple chose to come back to, asked once the others run out.
   * 'probe': a check on one partner's Tier A rule (DECISIONS.md #166).
   */
  kind: 'calibration' | 'active' | 'probe' | 'partner' | 'later';
  /** For a probe: whose Tier A rule it checks (0 = partner 1). */
  probePartner?: 0 | 1;
  /** Flagged to discuss together. */
  flagged: boolean;
  /** Set when the partner already answered this one (separate answering). */
  partnerAnswer?: 'left' | 'right' | 'tie';
  /** Each partner gets a better program in a different pair: a harder question (DECISIONS.md #165). */
  atOdds: boolean;
}

export interface ConflictView {
  id: string;
  kind: Conflict['kind'];
  text: string;
  links?: LinkView[];
  comparisonIds?: string[];
  /** Disagreements: the two answers, by who gave them. */
  answers?: Array<{ by: 'me' | 'partner'; winner: 'left' | 'right' | 'tie' }>;
  left?: PairView;
  right?: PairView;
}

/** A question flagged to discuss, with the couple's answer so far (if any). */
export interface FlaggedView {
  key: string;
  left: PairView;
  right: PairView;
  /** Which side the latest counted answer chose, or null if not answered yet. */
  answer: 'left' | 'right' | 'tie' | null;
  deferred: boolean;
}

/** A rule or answer link the couple dropped while resolving a circle (a rule exception). */
export interface SetAsideView {
  higher: string;
  lower: string;
  higherPair: PairView | null;
  lowerPair: PairView | null;
  /** What it was: "Your answer", "Tier A rule", … */
  source: LinkSource;
  /** The rule or answer, as the subject of a sentence: "Sam’s Tier A rule", "Your answer". */
  rule: string;
  /** When it was overridden, and by whom. */
  at: string | null;
  by: 'me' | 'partner' | null;
}

export interface Analysis {
  hasBothLists: boolean;
  question: QuestionView | null;
  flagged: FlaggedView[];
  /** Questions waiting to come back to. */
  deferred: number;
  confidence: number;
  answered: number;
  done: boolean;
  /** Where each partner's Tier A rule stands, given the answers (DECISIONS.md #166). */
  tierA: [TierARuleStatus, TierARuleStatus];
  conflicts: ConflictView[];
  /** Links dropped earlier, which can be brought back (bug log #33). */
  setAside: SetAsideView[];
}

export interface AnalyzeOptions {
  me: string;
  names: [string, string];
  answerMode: 'together' | 'separately';
}

export function analyze(data: CoupleData, opts: AnalyzeOptions): Analysis {
  const input = buildEngineInput(data);
  const hasBothLists = input.lists[0].some((e) => e.acceptable) && input.lists[1].some((e) => e.acceptable);
  const { pairs, conflicts, list, posterior, graph } = runEngine(input);
  const byId = new Map(pairs.map((p) => [p.id, p]));
  const view = pairViewer(input);
  const viewById = (id: string) => {
    const p = byId.get(id);
    return p ? view(p) : undefined;
  };

  const atOdds = (a: string, b: string) => {
    const [x, y] = [byId.get(a), byId.get(b)];
    return !!x && !!y && isAtOdds(x, y);
  };

  const rankOf = (id: string) => {
    const i = list.position.get(id);
    return i === undefined ? null : i + 1;
  };
  const status = learningStatus(list, posterior, input.comparisons);
  const stored = (data.couple.settings ?? {}) as StoredSettings;
  const counted = effectiveComparisons(input.comparisons).counted;
  const answeredKeys = new Set(counted.map((c) => questionKey(c.left, c.right)));
  const deferred = (stored.deferredQuestions ?? []).filter((k) => !answeredKeys.has(k));
  const flaggedKeys = new Set(stored.flaggedQuestions ?? []);
  const splitKey = (k: string) => k.split('#') as [string, string];
  const ctx = { programs: shortNamed(input.programs, input.lists), partnerNames: opts.names };
  const key = (a: string, b: string) => (a < b ? `${a}#${b}` : `${b}#${a}`);

  let question: QuestionView | null = null;
  if (hasBothLists) {
    if (opts.answerMode === 'separately') {
      // Ask what my partner answered and I haven't (so both of us answer the same questions),
      // then new questions that neither of us has asked or settled.
      const mine = new Set(input.comparisons.filter((c) => c.answeredBy === opts.me).map((c) => key(c.left, c.right)));
      const agreed = new Set(input.comparisons.filter((c) => c.bothAgreed).map((c) => key(c.left, c.right)));
      const pending = input.comparisons.find(
        (c) =>
          c.answeredBy &&
          c.answeredBy !== opts.me &&
          !mine.has(key(c.left, c.right)) &&
          !agreed.has(key(c.left, c.right)),
      );
      const l = pending && viewById(pending.left);
      const r = pending && viewById(pending.right);
      if (pending && l && r) {
        question = {
          left: l,
          right: r,
          kind: 'partner',
          partnerAnswer: pending.winner,
          flagged: flaggedKeys.has(questionKey(l.id, r.id)),
          atOdds: atOdds(l.id, r.id),
        };
      } else {
        question = toQuestion(nextQuestions(list, posterior, 1, { comparisons: input.comparisons, skip: deferred })[0]);
      }
    } else {
      question = toQuestion(nextQuestions(list, posterior, 1, { comparisons: input.comparisons, skip: deferred })[0]);
    }
    // Nothing else to ask: bring back the ones saved for later, oldest first.
    for (const k of deferred) {
      if (question) break;
      const [a, b] = splitKey(k);
      const l = viewById(a);
      const r = viewById(b);
      if (l && r) question = { left: l, right: r, kind: 'later', flagged: flaggedKeys.has(k), atOdds: atOdds(a, b) };
    }
  }

  const flagged: FlaggedView[] = [];
  for (const k of flaggedKeys) {
    const [a, b] = splitKey(k);
    const l = viewById(a);
    const r = viewById(b);
    if (!l || !r) continue;
    const c = counted.find((x) => questionKey(x.left, x.right) === k);
    const won = c ? (c.winner === 'tie' ? 'tie' : c.winner === 'left' ? c.left : c.right) : null;
    flagged.push({
      key: k,
      left: l,
      right: r,
      answer: won === null ? null : won === 'tie' ? 'tie' : won === a ? 'left' : 'right',
      deferred: deferred.includes(k),
    });
  }

  function toQuestion(q: ReturnType<typeof nextQuestions>[number] | undefined): QuestionView | null {
    if (!q) return null;
    const l = viewById(q.left);
    const r = viewById(q.right);
    return l && r
      ? {
          left: l,
          right: r,
          kind: q.kind,
          probePartner: q.probePartner,
          flagged: flaggedKeys.has(questionKey(l.id, r.id)),
          atOdds: atOdds(l.id, r.id),
        }
      : null;
  }

  return {
    hasBothLists,
    question,
    flagged,
    deferred: deferred.length,
    confidence: status.confidence,
    answered: effectiveComparisons(input.comparisons).counted.length,
    done: status.done,
    tierA: graph.tierA,
    conflicts: conflicts.map((c) => conflictView(c)),
    setAside: setAsideViews(),
  };

  /** Each exception, with what it overrides (read from the graph as it would be without exceptions). */
  function setAsideViews(): SetAsideView[] {
    if (!input.exceptions.length) return [];
    const full = buildConstraintGraph(pairs, { ...input, exceptions: [] });
    return input.exceptions.flatMap((e) => {
      const x = full.index.get(e.higher);
      const y = full.index.get(e.lower);
      // A pair that's gone (a program was removed) has nothing to bring back.
      if (x === undefined || y === undefined) return [];
      const reasons = reasonsBetween(full, x, y).filter((r) => r.kind !== 'pin');
      if (!reasons.length) return [];
      const meta = data.exceptions.find((x) => x.higher_pair === e.higher && x.lower_pair === e.lower);
      return [
        {
          higher: e.higher,
          lower: e.lower,
          higherPair: viewById(e.higher) ?? null,
          lowerPair: viewById(e.lower) ?? null,
          source: linkSource({ reasons }, opts.names),
          rule: ruleName(reasons, opts.names),
          at: meta?.created_at ?? null,
          by: meta?.created_by ? (meta.created_by === opts.me ? 'me' : 'partner') : null,
        },
      ];
    });
  }

  function conflictView(c: Conflict): ConflictView {
    const base = { id: c.id, kind: c.kind, text: describeConflict(ctx, c) };
    switch (c.kind) {
      case 'cycle':
        return {
          ...base,
          links: c.links.map((l) => ({
            ...l,
            text: describeLink(ctx, l),
            fromPair: viewById(l.from) ?? null,
            toPair: viewById(l.to) ?? null,
            fromRank: rankOf(l.from),
            toRank: rankOf(l.to),
            source: linkSource(l, opts.names),
          })),
        };
      case 'surprising_answer':
        return {
          ...base,
          comparisonIds: [c.comparison.id],
          left: viewById(c.comparison.left),
          right: viewById(c.comparison.right),
          answers: [{ by: c.comparison.answeredBy === opts.me ? 'me' : 'partner', winner: c.comparison.winner }],
        };
      case 'disagreement': {
        const first = c.comparisons[0];
        // Express both answers relative to the first comparison's left/right.
        const answers = c.comparisons.map((x: Comparison) => ({
          by: (x.answeredBy === opts.me ? 'me' : 'partner') as 'me' | 'partner',
          winner:
            x.winner === 'tie'
              ? ('tie' as const)
              : (x.winner === 'left' ? x.left : x.right) === first.left
                ? ('left' as const)
                : ('right' as const),
        }));
        return {
          ...base,
          comparisonIds: c.comparisons.map((x: Comparison) => x.id),
          left: viewById(first.left),
          right: viewById(first.right),
          answers,
        };
      }
    }
  }
}

/**
 * A link's main reason as the subject of a sentence: "Sam’s Tier A rule", "Your answer". When
 * several hold, the one the couple set is named (an answer or move, then a Tier A rule), not
 * the automatic one.
 */
function ruleName(reasons: EdgeReason[], names: [string, string]): string {
  const order = ['answer', 'pin', 'tier_a', 'no_match_bottom', 'dominance'];
  const main = [...reasons].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))[0];
  const one = (r: EdgeReason) => {
    switch (r.kind) {
      case 'tier_a':
        return `${names[r.partner]}’s Tier A rule`;
      case 'answer':
        return 'Your answer';
      case 'dominance':
        return 'The automatic rule (better for both, no farther apart)';
      case 'no_match_bottom':
        return 'The No Match rule';
      case 'pin':
        return r.source === 'manual_drag' ? 'Your move' : 'Your choice';
    }
  };
  return main ? one(main) : 'A rule';
}
