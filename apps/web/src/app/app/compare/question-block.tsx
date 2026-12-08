'use client';
import { Check, Clock, Flag } from 'lucide-react';
import { useState } from 'react';
import { PairLarge } from '@/components/pair';
import { Button } from '@/components/ui/button';
import type { QuestionView } from '@/lib/analysis';
import { cn } from '@/lib/cn';

/** One suggested question: the two pairs, the answer buttons, and notes about what kind of question it is. */
export function QuestionBlock({
  q,
  names,
  hideTierOf,
  partnerName,
  busy,
  onChoose,
  onLater,
  undo,
}: {
  q: QuestionView;
  names: [string, string];
  hideTierOf: 0 | 1 | null;
  partnerName: string;
  busy: boolean;
  onChoose: (winner: 'left' | 'right' | 'tie', flag: boolean) => void;
  onLater: (flag: boolean) => void;
  undo: React.ReactNode;
}) {
  // Keyed by question, so the box starts as the question's current flag.
  const [flag, setFlag] = useState(q.flagged);
  return (
    <section aria-label="Question" className={cn('flex flex-col gap-4 transition-opacity', busy && 'opacity-60')}>
      {q.kind === 'partner' ? (
        <p className="rounded-2xl border border-glass-border bg-accent-soft/80 px-4 py-3 text-sm text-accent">
          {partnerName} answered this one — what’s your take? (You’ll see if you differ.)
        </p>
      ) : null}
      {q.kind === 'later' ? (
        <p className="rounded-2xl border border-glass-border bg-glass-strong px-4 py-3 text-sm">
          You saved this one for later. Ready to answer it?
        </p>
      ) : null}
      {q.kind === 'probe' && q.probePartner !== undefined ? (
        <p
          className="rounded-2xl border border-glass-border bg-glass-strong px-4 py-3 text-sm"
          data-testid="probe-note"
        >
          A check on the Tier A rule. One pair has a Tier A program for {names[q.probePartner]} but is farther apart.
          Your list puts Tier A first. If you’d pick the other pair, the rule is turned off for {names[q.probePartner]}{' '}
          and your answers decide instead.
        </p>
      ) : null}
      {q.atOdds ? (
        <p
          className="rounded-2xl border border-glass-border bg-glass-strong px-4 py-3 text-sm"
          data-testid="at-odds-note"
        >
          A harder one: each of you gets a better program in a different pair. Talk it through. If you can’t settle it,
          choose Too Close to Call or come back to it later.
        </p>
      ) : null}
      <div className="grid gap-4 md:grid-cols-[1fr_auto_1fr] md:items-stretch">
        <PairLarge
          pair={q.left}
          names={names}
          hideTierOf={hideTierOf}
          action={<ChoiceButton disabled={busy} onChoose={() => onChoose('left', flag)} />}
        />
        <div className="flex items-center justify-center">
          <span className="glass glass-strong flex h-[52px] w-[52px] items-center justify-center rounded-full font-display text-base font-semibold text-muted">
            or
          </span>
        </div>
        <PairLarge
          pair={q.right}
          names={names}
          hideTierOf={hideTierOf}
          action={<ChoiceButton disabled={busy} onChoose={() => onChoose('right', flag)} />}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="h-4 w-4 accent-[var(--action)]"
            checked={flag}
            onChange={(e) => setFlag(e.target.checked)}
            data-testid="flag"
          />
          <Flag className="h-4 w-4 text-warn" aria-hidden /> Flag to discuss together
        </label>
        <div className="flex flex-wrap gap-2">
          {undo}
          <Button variant="secondary" disabled={busy} onClick={() => onLater(flag)}>
            <Clock className="h-4 w-4" aria-hidden /> Come Back to This Later
          </Button>
          <Button variant="secondary" disabled={busy} onClick={() => onChoose('tie', flag)}>
            Too Close to Call
          </Button>
        </div>
      </div>
      <p className="text-xs text-muted">
        Every answer holds in your list. If one ever clashes with a rule or another answer, we’ll show you both and you
        choose.
      </p>
    </section>
  );
}

function ChoiceButton({ disabled, onChoose }: { disabled: boolean; onChoose: () => void }) {
  return (
    <Button className="w-full" disabled={disabled} onClick={onChoose}>
      <Check className="h-4 w-4" aria-hidden /> Choose This Pair
    </Button>
  );
}
