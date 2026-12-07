'use client';
import { Plus, TriangleAlert, Undo2, X } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { WhyText } from '@/components/pair';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/cn';
import { RANK_LIMIT, type FinalList, type MoveResult } from '@/lib/final-list';
import { useFooterLift } from '@/lib/use-footer-lift';

/**
 * After restoring a version: pairs with programs added since are kept off the list, so it
 * matches the saved one (bug log #35). They wait in "Not on your list"; one button brings
 * them all in.
 */
export function HeldNotice({
  held,
  names,
  onRelease,
}: {
  held: NonNullable<FinalList['held']>;
  names: [string, string];
  onRelease: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <Card className="flex flex-col gap-2 border-warn/40 bg-warn-soft/70 p-4 sm:p-4" data-testid="held">
      <h2 className="small-title">Kept off after restoring</h2>
      <p className="text-xs text-muted">
        These programs were added after the version you restored, so {held.pairs} pair{held.pairs === 1 ? '' : 's'} with
        them {held.pairs === 1 ? 'is' : 'are'} kept off the list for now. Add any of them from “Not on your list”, or
        bring them all in.
      </p>
      <ul className="flex flex-col gap-1 text-[13px]">
        {([0, 1] as const).flatMap((k) =>
          held.programs[k].map((p) => (
            <li key={`${k}:${p.id}`} className="flex items-center gap-1.5">
              <span
                className={cn('h-2 w-2 shrink-0 rounded-full', k === 0 ? 'bg-partner-1' : 'bg-partner-2')}
                aria-hidden
              />
              <span className={cn('font-semibold', k === 0 ? 'text-accent' : 'text-plum-deep')}>{p.short}</span>
              <span className="text-muted">({names[k]})</span>
            </li>
          )),
        )}
      </ul>
      <Button
        size="sm"
        variant="secondary"
        className="self-start"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await onRelease();
          setBusy(false);
        }}
      >
        <Plus className="h-4 w-4" aria-hidden /> Bring Them All In
      </Button>
    </Card>
  );
}

/**
 * Floating notice for a move that clashes with a rule (bug log #20). The row stays where it
 * was dropped; the couple can undo it, or resolve the clash on the Conflicts step. While any
 * clash is unresolved, a smaller notice stays up.
 */
export function ClashNotice({
  clash,
  unresolved,
  names,
  onUndo,
  onClose,
}: {
  clash: { pinId: string; pairId: string; parts: Extract<MoveResult, { ok: false }>['parts'] } | null;
  unresolved: boolean;
  names: [string, string];
  onUndo: () => void;
  onClose: () => void;
}) {
  if (!clash && !unresolved) return null;
  const href = clash ? `/app/conflicts?pair=${encodeURIComponent(clash.pairId)}` : '/app/conflicts';
  return (
    <div
      role={clash ? 'alert' : 'status'}
      data-testid="clash-notice"
      className="pointer-events-auto w-full rounded-[20px] border border-warn/60 bg-surface p-4 shadow-glass sm:w-[420px]"
    >
      <div className="flex items-start gap-3">
        <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0 text-warn" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-warn">
            {clash
              ? 'Kept where you put it, but it clashes with something you set'
              : 'Your list has a conflict to resolve'}
          </p>
          {clash ? (
            <p className="mt-1 text-[13px]">
              <WhyText parts={clash.parts} names={names} />
            </p>
          ) : (
            <p className="mt-1 text-[13px] text-muted">
              Rows involved stay where you put them until you choose what gives way.
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            {clash ? (
              <Button size="sm" variant="secondary" onClick={onUndo}>
                <Undo2 className="h-4 w-4" aria-hidden /> Undo Move
              </Button>
            ) : null}
            <Link href={href} className={buttonVariants({ size: 'sm' })}>
              Resolve on Conflicts
            </Link>
          </div>
        </div>
        {clash ? (
          <button
            onClick={onClose}
            className="flex min-h-9 min-w-9 items-center justify-center rounded-[10px] text-muted hover:bg-surface-2"
            aria-label="Hide this notice"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        ) : null}
      </div>
    </div>
  );
}

/** Floating badge while the list is longer than NRMP allows. */
export function OverLimitBadge({ count, over }: { count: number; over: number }) {
  const footerLift = useFooterLift(); // keeps the badge above the footer
  if (over <= 0) return null;
  return (
    <div
      role="status"
      data-testid="over-limit"
      style={{ marginBottom: footerLift }}
      className="fixed bottom-4 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full border border-warn bg-warn-soft px-3 py-2 text-xs font-medium text-warn shadow-glass sm:px-4 sm:text-sm"
    >
      <TriangleAlert className="h-4 w-4" aria-hidden />
      {count} / {RANK_LIMIT} — {over} over the limit
    </div>
  );
}
