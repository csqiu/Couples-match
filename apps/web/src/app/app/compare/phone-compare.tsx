'use client';
/**
 * This or that on a phone (docs/phone-compare-conflicts-spec.md, part 3): both pairs and
 * the answer buttons on one screen, and a tap on a pair is the answer. DECISIONS #181.
 */
import { CircleHelp, Clock, Flag, Undo2 } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Avatar } from '@/components/avatar';
import { headerIcon } from '@/components/header-link';
import { PairCompact, PairOr } from '@/components/pair-compact';
import { Button } from '@/components/ui/button';
import type { QuestionView } from '@/lib/analysis';
import { cn } from '@/lib/cn';
import { HowToAnswerSheet } from './how-to-answer';

/** How long the picked card stays filled before the next question (none with "reduce motion"). */
const FILL_MS = 300;

/** The title row, the one-line prompt and the thin "List confidence" line. */
export function PhoneCompareHeader({
  pct,
  answered,
  done,
  hasQuestion,
  conflicts,
  saveStatus,
  together,
}: {
  pct: number;
  answered: number;
  done: boolean;
  hasQuestion: boolean;
  conflicts: number;
  /** "Saving…" or "All answers saved.", once there is an answer this session. */
  saveStatus: string | null;
  together: boolean;
}) {
  const [help, setHelp] = useState(false);
  const [more, setMore] = useState(false);
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <h1 className="page-title text-[22px]">This or that</h1>
        <button
          type="button"
          onClick={() => setHelp(true)}
          aria-label="How to answer these"
          aria-haspopup="dialog"
          className={cn(headerIcon, 'glass-strong border-glass-border text-text')}
          data-testid="how-to-answer"
        >
          <CircleHelp className="h-5 w-5" aria-hidden />
        </button>
      </div>
      <p className="text-sm text-muted">
        Imagine you were offered both. Tap the pair you’d rather match into{together ? ', as a couple' : ''}.
      </p>
      <button
        type="button"
        onClick={() => setMore((m) => !m)}
        aria-expanded={more}
        aria-controls="confidence-more"
        className="flex min-h-11 w-full items-center gap-3 text-left text-xs"
      >
        <span className="font-medium">List confidence</span>
        <span
          className="h-1.5 flex-1 overflow-hidden rounded-full bg-text/8"
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="List confidence"
        >
          <span
            className="block h-full rounded-full bg-[linear-gradient(90deg,var(--partner-1),var(--partner-2))] transition-[width] duration-500 motion-reduce:transition-none"
            style={{ width: `${pct}%` }}
          />
        </span>
        <span className="font-mono tabular-nums text-muted">
          <span data-testid="confidence">{pct}%</span> · {answered} answer{answered === 1 ? '' : 's'}
        </span>
      </button>
      <p id="confidence-more" hidden={!more && !done} className="pb-1 text-xs text-muted">
        {done ? (
          <>
            Your list is in good shape. You can stop here{hasQuestion ? ' or keep answering' : ''}. Next:{' '}
            <Link href="/app/conflicts" className="font-medium text-accent underline-offset-2 hover:underline">
              resolve conflicts{conflicts ? ` (${conflicts})` : ''}
            </Link>
            .
          </>
        ) : (
          'Your full list is ready on the Final list step at any time; more answers just sharpen it.'
        )}
        {saveStatus ? (
          <span className="ml-1" aria-live="polite" data-testid="save-status">
            {saveStatus}
          </span>
        ) : null}
      </p>
      <HowToAnswerSheet open={help} onClose={() => setHelp(false)} />
    </div>
  );
}

/** One suggested question: two compact cards you tap, and the small answer row under them. */
export function PhoneQuestion({
  q,
  names,
  hideTierOf,
  partnerName,
  partnerSlot,
  busy,
  details,
  onChoose,
  onLater,
  onUndo,
}: {
  q: QuestionView;
  names: [string, string];
  hideTierOf: 0 | 1 | null;
  partnerName: string;
  partnerSlot: 1 | 2;
  busy: boolean;
  /** Maps and full names on the cards. */
  details: boolean;
  onChoose: (winner: 'left' | 'right' | 'tie', flag: boolean) => void;
  onLater: (flag: boolean) => void;
  /** Takes back the last answer of this session, when there is one. */
  onUndo: (() => void) | null;
}) {
  // Keyed by question, so both start fresh for each one.
  const [flag, setFlag] = useState(q.flagged);
  const [picked, setPicked] = useState<'left' | 'right' | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);
  // One tap, one answer: nothing takes a tap while a card is filled or the list is recalculating.
  const locked = busy || picked !== null;

  function pick(side: 'left' | 'right') {
    if (locked) return;
    setPicked(side);
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    timer.current = setTimeout(() => onChoose(side, flag), still ? 0 : FILL_MS);
  }

  return (
    <section aria-label="Question" className="flex flex-col gap-3">
      {q.kind === 'partner' ? (
        <p className="flex items-center gap-2 text-[13px] text-accent">
          <Avatar name={partnerName} slot={partnerSlot} size="sm" />
          {partnerName} answered this one. What’s your take?
        </p>
      ) : null}
      {q.kind === 'later' ? <p className="text-[13px] text-muted">You saved this one for later.</p> : null}
      {q.atOdds ? (
        <p className="text-[13px] text-muted" data-testid="at-odds-note">
          A harder one: each of you gets a better program in a different pair. Talk it through.
        </p>
      ) : null}
      <div className="flex flex-col gap-2.5">
        <PairCompact
          pair={q.left}
          names={names}
          hideTierOf={hideTierOf}
          details={details}
          onChoose={() => pick('left')}
          chosen={picked === 'left'}
          disabled={locked}
        />
        <PairOr />
        <PairCompact
          pair={q.right}
          names={names}
          hideTierOf={hideTierOf}
          details={details}
          onChoose={() => pick('right')}
          chosen={picked === 'right'}
          disabled={locked}
        />
      </div>
      <div className={cn('flex items-center gap-1.5 transition-opacity', locked && 'opacity-60')}>
        <Button
          variant="secondary"
          className="min-w-0 flex-1 px-2 whitespace-nowrap max-[359px]:text-[13px]"
          disabled={locked}
          onClick={() => onChoose('tie', flag)}
        >
          Too Close to Call
        </Button>
        <Button
          variant="secondary"
          className="shrink-0 px-3.5 max-[359px]:w-11 max-[359px]:px-0"
          disabled={locked}
          onClick={() => onLater(flag)}
          aria-label="Come back to this later"
        >
          <Clock className="h-4 w-4" aria-hidden /> <span className="max-[359px]:hidden">Later</span>
        </Button>
        <Button
          variant="secondary"
          size="icon"
          className={cn('shrink-0', flag && 'bg-warn-soft ring-2 ring-warn')}
          aria-label="Flag to discuss together"
          aria-pressed={flag}
          onClick={() => setFlag((f) => !f)}
          data-testid="flag"
        >
          <Flag className={cn('h-4 w-4 text-warn', flag && 'fill-current')} aria-hidden />
        </Button>
        {onUndo ? (
          <Button variant="ghost" size="icon" className="shrink-0" aria-label="Undo last answer" onClick={onUndo}>
            <Undo2 className="h-4 w-4" aria-hidden />
          </Button>
        ) : null}
      </div>
    </section>
  );
}
