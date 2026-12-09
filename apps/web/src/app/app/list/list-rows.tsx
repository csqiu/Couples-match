'use client';
import { useDroppable } from '@dnd-kit/core';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ArrowDownUp, GripVertical, Lock, X } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { PairDetails, PairMedium, PairNames, WhyText } from '@/components/pair';
import { BAND_ROW, BandBadge } from '@/components/proximity';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { RANK_LIMIT, type ListRow } from '@/lib/final-list';
import type { RowReach } from './simulator';

/** One row of the final list: rank, drag handle, the pair (opens its details card), distance. */
export function Row({
  row,
  names,
  hideTierOf = null,
  total,
  overLimit,
  onRemove,
  reach,
  onPicked,
  holds,
  focused,
  free,
  dragNote,
}: {
  row: ListRow;
  names: [string, string];
  /** The partner whose tiers are private to me, if any. */
  hideTierOf?: 0 | 1 | null;
  total: number;
  overLimit: boolean;
  onRemove?: () => void;
  reach?: RowReach;
  /** The details card was clicked open (true) or closed (false). */
  onPicked?: (on: boolean) => void;
  /** "What holds it here", while this row's brackets are shown. */
  holds?: ReactNode;
  /** Its brackets are showing. */
  focused?: boolean;
  /** The focused or dragged row can pass this one without changing where the couple matches. */
  free?: boolean;
  /** Shown on the row while it is dragged ("Same match either way"). */
  dragNote?: string | null;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: row.pairId,
    disabled: row.locked,
    // Animate every change of place (a drop, an Undo, a recalculated list), not only during a drag.
    animateLayoutChanges: () => true,
  });
  // The short names shown on the row come first, so voice control ("click MGH IM") finds it (WCAG 2.5.3).
  const [s0, s1] = row.pair.sides;
  const label = `Rank ${row.rank}: ${s0?.short ?? 'No Match'} ${s1?.short ?? 'No Match'}. ${names[0]} ${s0?.name ?? 'No Match'}; ${names[1]} ${s1?.name ?? 'No Match'}. Show details.`;
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        // Compact rows (bug log #45): a little less on phones, where the names stack.
        'relative rounded-[14px] border px-1.5 py-1 sm:px-2 sm:py-0.5',
        BAND_ROW[row.band],
        overLimit && 'opacity-45 grayscale',
        reach === 'out' && 'opacity-35 grayscale',
        reach === 'match' && 'ring-2 ring-action ring-offset-2 ring-offset-bg',
        focused && 'bg-surface ring-2 ring-action/55',
        // The focused row can trade places with this one and the match stays the same.
        free && 'outline-1 outline-offset-1 outline-action/60 outline-dashed',
        isDragging && 'relative z-10 border-action bg-surface opacity-90 shadow-glass',
      )}
      data-band={row.band}
      data-pair-id={row.pairId}
      data-over-limit={overLimit || undefined}
      data-reach={reach}
      data-free={free || undefined}
    >
      {row.free[0] > 0 && !isDragging ? (
        <span
          className="absolute -top-[9px] left-1 z-[1] flex h-4 w-4 items-center justify-center rounded-full bg-surface text-muted"
          title="This row and the one above can go in either order. It doesn’t change where you match."
          data-testid="free-swap"
        >
          <ArrowDownUp className="h-3 w-3" aria-hidden />
          <span className="sr-only">Can swap with the row above without changing where you match.</span>
        </span>
      ) : null}
      {isDragging && dragNote ? (
        <span
          className="absolute -top-2.5 right-3 z-[2] rounded-full bg-action px-2 py-0.5 text-[11px] font-semibold text-white shadow-glass"
          data-testid="drag-note"
        >
          {dragNote}
        </span>
      ) : null}
      {reach === 'match' ? <p className="mb-1 ml-[4.25rem] text-xs font-semibold text-accent">You match here</p> : null}
      <div className="grid grid-cols-[2.25rem_1.5rem_minmax(0,1fr)_auto] items-center gap-x-2 sm:grid-cols-[2.5rem_1.5rem_minmax(0,1fr)_11.5rem] sm:gap-x-3">
        <span className="text-right font-mono text-[15px] font-semibold tabular-nums text-plum-deep">
          {row.rank}
          {overLimit ? <span className="sr-only"> (past the {RANK_LIMIT}-rank limit, won’t be submitted)</span> : null}
          {reach === 'out' ? <span className="sr-only"> (out of reach in this outcome)</span> : null}
        </span>
        {row.locked ? (
          <span
            className="flex min-h-10 items-center justify-center text-muted sm:min-h-8"
            title="Locked at the end of the list"
          >
            <Lock className="h-4 w-4" aria-label="Locked" />
          </span>
        ) : (
          <button
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            className="flex min-h-10 cursor-grab touch-none items-center justify-center rounded-[10px] text-muted hover:bg-glass-strong sm:min-h-8"
            aria-label={`Drag rank ${row.rank}`}
          >
            <GripVertical className="h-4 w-4" aria-hidden />
          </button>
        )}
        <PairDetails
          label={label}
          onPinnedChange={onPicked}
          trigger={<PairNames pair={row.pair} columns className="min-h-10 content-center py-0.5 sm:min-h-8" />}
        >
          <PairMedium
            pair={row.pair}
            names={names}
            hideTierOf={hideTierOf}
            heading={`Rank ${row.rank} of ${total}`}
            why={<WhyText parts={row.whyParts} names={names} fallback={row.why} />}
          >
            {holds}
            <Link
              href={`/app/compare?mode=specific&a=${encodeURIComponent(row.pairId)}`}
              className={buttonVariants({ variant: 'secondary', size: 'sm', className: 'self-start' })}
            >
              <ArrowDownUp className="h-4 w-4" aria-hidden /> Compare with Another Pair
            </Link>
          </PairMedium>
        </PairDetails>
        <div className="flex items-center justify-end gap-1">
          <BandBadge band={row.band} bandLabel={row.bandLabel} distanceMi={row.distanceMi} compact />
          {onRemove ? (
            <button
              className="flex min-h-9 min-w-9 items-center justify-center rounded-[10px] text-muted hover:bg-glass-strong hover:text-text"
              onClick={onRemove}
              aria-label={`Take rank ${row.rank} off the list`}
              title="You added this pair. Take it off the list."
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          ) : null}
        </div>
      </div>
    </li>
  );
}

/** How many rows fall in each distance band (label and icon, not color alone). */
export function BandCounts({ rows }: { rows: ListRow[] }) {
  const counts = new Map<ListRow['band'], { label: string; n: number }>();
  for (const r of rows) {
    const c = counts.get(r.band) ?? { label: r.bandLabel, n: 0 };
    c.n++;
    counts.set(r.band, c);
  }
  return (
    <ul className="flex flex-wrap gap-1.5 px-1 pt-1" aria-label="Rows by distance">
      {[...counts].map(([band, c]) => (
        <li key={band}>
          <BandBadge band={band} bandLabel={`${c.label} · ${c.n}`} distanceMi={null} />
        </li>
      ))}
    </ul>
  );
}

/** Drop zone under the last row: a pair dropped here joins the list in its own place. */
export function ListEnd() {
  const { setNodeRef, isOver } = useDroppable({ id: 'list-end' });
  return (
    <div
      ref={setNodeRef}
      className={cn(
        'mt-2 rounded-[16px] border border-dashed border-border px-3 py-3 text-center text-xs text-muted',
        isOver && 'border-action bg-action-soft text-text',
      )}
    >
      Drop a pair from “Not on your list” onto a row to put it there, or here to add it in its own place.
    </div>
  );
}

/** Column headings above the rows: rank, each partner, distance. */
export function ColumnHeader({ names }: { names: [string, string] }) {
  return (
    <div className="mt-1 mb-2 ml-5 grid grid-cols-[2.25rem_1.5rem_minmax(0,1fr)_auto] gap-x-2 px-1.5 sm:ml-6 font-mono text-[11px] font-medium tracking-[0.08em] text-muted uppercase sm:grid-cols-[2.5rem_1.5rem_minmax(0,1fr)_11.5rem] sm:gap-x-3 sm:px-2">
      <span className="text-right">#</span>
      <span />
      <span className="grid grid-cols-1 sm:grid-cols-2 sm:gap-3">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-partner-1" aria-hidden />
          {names[0]}
          <span className="sm:hidden"> / {names[1]}</span>
        </span>
        <span className="hidden items-center gap-1.5 sm:flex">
          <span className="h-2 w-2 rounded-full bg-partner-2" aria-hidden />
          {names[1]}
        </span>
      </span>
      <span className="text-right">Distance</span>
    </div>
  );
}
