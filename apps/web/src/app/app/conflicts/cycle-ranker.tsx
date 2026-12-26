'use client';
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ChevronDown, ChevronUp, GripVertical } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import { PairChip, PairNames } from '@/components/pair';
import { BandBadge } from '@/components/proximity';
import { Button } from '@/components/ui/button';
import type { LinkView, PairView } from '@/lib/analysis';
import { cn } from '@/lib/cn';
import { cyclePairs, planCycle } from '@/lib/cycle-order';

/** The pairs of a circle, the order the couple has them in, and what that order sets aside. */
export function useCycleOrder(links: LinkView[]) {
  const views = useMemo(() => {
    const m = new Map<string, { pair: PairView; rank: number | null }>();
    for (const l of links) {
      if (l.fromPair) m.set(l.from, { pair: l.fromPair, rank: l.fromRank });
      if (l.toPair) m.set(l.to, { pair: l.toPair, rank: l.toRank });
    }
    return m;
  }, [links]);
  // Start with the circle's own order, from the pair highest on the list now: that keeps
  // every link but one, so the couple starts from the smallest change.
  const [order, setOrder] = useState(() => {
    const ring = cyclePairs(links);
    const rank = (id: string) => views.get(id)?.rank ?? Infinity;
    const start = ring.reduce((best, id, i) => (rank(id) < rank(ring[best]) ? i : best), 0);
    return [...ring.slice(start), ...ring.slice(0, start)];
  });
  const plan = useMemo(() => planCycle(links, order), [links, order]);
  return { views, order, setOrder, plan };
}

/**
 * A circle of answers and rules (A above B above C above A) can't all hold. Instead of
 * picking a link to break, the couple drags the pairs into the order they want; the links
 * that order goes against are listed as they drag and set aside when they save.
 */
export function CycleRanker({
  links,
  names,
  disabled,
  onSave,
}: {
  links: LinkView[];
  names: [string, string];
  disabled: boolean;
  onSave: (plan: { order: string[]; drop: LinkView[]; keep: LinkView[] }) => void;
}) {
  const { views, order, setOrder, plan } = useCycleOrder(links);
  const dndId = useId();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const move = (from: number, to: number) =>
    setOrder((o) => arrayMove(o, from, Math.max(0, Math.min(o.length - 1, to))));
  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    move(order.indexOf(String(e.active.id)), order.indexOf(String(e.over.id)));
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">
        Your answers and rules put these {order.length} pairs in a circle, so they can’t all be true. Drag them into the
        order you want, best first, then save.
      </p>
      <DndContext id={dndId} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={order} strategy={verticalListSortingStrategy}>
          <ol className="flex flex-col gap-2" data-testid="cycle-order">
            {order.map((id, i) => {
              const v = views.get(id);
              return (
                <SortRow key={id} id={id} index={i} count={order.length} disabled={disabled} onMove={move}>
                  {v ? (
                    <span className="flex min-w-0 flex-1 items-center gap-2 rounded-[14px] border border-border bg-surface px-2.5 py-2 sm:gap-3 sm:px-3">
                      <PairNames pair={v.pair} className="flex-1" />
                      <BandBadge
                        band={v.pair.band}
                        bandLabel={v.pair.bandLabel}
                        distanceMi={v.pair.distanceMi}
                        compact
                      />
                    </span>
                  ) : (
                    <span className="flex-1 text-sm text-muted">A pair no longer on your lists</span>
                  )}
                </SortRow>
              );
            })}
          </ol>
        </SortableContext>
      </DndContext>

      <div
        className="rounded-[16px] border border-border bg-surface-2/70 px-4 py-3 text-[13px]"
        aria-live="polite"
        data-testid="cycle-drop"
      >
        <p className="font-medium">This order sets aside:</p>
        <ul className="mt-1.5 flex flex-col gap-1.5">
          {plan.drop.map((l) => (
            <li key={`${l.from}>${l.to}`} className="flex flex-wrap items-center gap-1.5">
              <span className="eyebrow text-muted">{l.source.label}</span>
              {l.fromPair ? <PairChip pair={l.fromPair} names={names} /> : null}
              <span className="text-muted">over</span>
              {l.toPair ? <PairChip pair={l.toPair} names={names} /> : null}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-muted">
          You can undo right after saving. Answers and rules you set aside are also listed under “Exceptions you’ve
          made”, where you can bring them back.
        </p>
      </div>

      <Button
        className="self-start"
        disabled={disabled}
        onClick={() => onSave({ order, drop: plan.drop, keep: plan.keep })}
        data-testid="cycle-save"
      >
        Save This Order
      </Button>
    </div>
  );
}

function SortRow({
  id,
  index,
  count,
  disabled,
  onMove,
  children,
}: {
  id: string;
  index: number;
  count: number;
  disabled: boolean;
  onMove: (from: number, to: number) => void;
  children: React.ReactNode;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id,
    disabled,
  });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'glass-row flex items-center gap-1 px-1.5 py-2 sm:gap-2 sm:px-2',
        isDragging && 'relative z-10 border-action bg-surface shadow-glass',
      )}
    >
      <span className="w-5 shrink-0 text-right font-mono text-[15px] font-semibold tabular-nums text-plum-deep">
        {index + 1}
      </span>
      <button
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        className="flex min-h-11 w-7 shrink-0 cursor-grab touch-none items-center justify-center rounded-[10px] text-muted hover:bg-glass-strong"
        aria-label={`Drag pair ${index + 1}`}
      >
        <GripVertical className="h-5 w-5" aria-hidden />
      </button>
      {children}
      <span className="flex flex-col">
        <button
          className="flex h-5.5 w-9 items-center justify-center rounded-md text-muted hover:bg-glass-strong disabled:opacity-30"
          disabled={disabled || index === 0}
          onClick={() => onMove(index, index - 1)}
          aria-label={`Move pair ${index + 1} up`}
        >
          <ChevronUp className="h-4 w-4" aria-hidden />
        </button>
        <button
          className="flex h-5.5 w-9 items-center justify-center rounded-md text-muted hover:bg-glass-strong disabled:opacity-30"
          disabled={disabled || index === count - 1}
          onClick={() => onMove(index, index + 1)}
          aria-label={`Move pair ${index + 1} down`}
        >
          <ChevronDown className="h-4 w-4" aria-hidden />
        </button>
      </span>
    </li>
  );
}
