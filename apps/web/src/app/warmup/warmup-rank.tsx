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
import { useId, type ReactNode } from 'react';
import { LookPreview } from '@/components/look-preview';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/cn';
import { fontOf, paletteOf, type FontId, type PaletteId } from '@/lib/looks';

// ---------------------------------------------------------------------------
// Ranking (the Rank step, without tiers)

export function RankStep({
  eyebrow,
  title,
  lead,
  aside,
  ids,
  onChange,
  render,
  label,
  next,
}: {
  eyebrow: string;
  title: string;
  lead: string;
  aside: string;
  ids: string[];
  onChange: (ids: string[]) => void;
  render: (id: string) => ReactNode;
  label: (id: string) => string;
  next: ReactNode;
}) {
  const dndId = useId();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    onChange(arrayMove(ids, ids.indexOf(String(e.active.id)), ids.indexOf(String(e.over.id))));
  };
  const nudge = (id: string, dir: -1 | 1) => {
    const i = ids.indexOf(id);
    const j = i + dir;
    if (j < 0 || j >= ids.length) return;
    onChange(arrayMove(ids, i, j));
  };
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow text-muted">{eyebrow}</p>
          <h1 className="page-title mt-2">{title}</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">{lead}</p>
        </div>
        {next}
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
        <DndContext
          id={dndId}
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={onDragEnd}
          accessibility={{
            screenReaderInstructions: {
              draggable:
                'To pick up an item, press space or enter. Use the arrow keys to move it. Press space or enter to drop, or escape to cancel.',
            },
          }}
        >
          <SortableContext items={ids} strategy={verticalListSortingStrategy}>
            <ol className="glass flex flex-col gap-2 p-3 sm:p-4">
              {ids.map((id, i) => (
                <SortableRow
                  key={id}
                  id={id}
                  rank={i + 1}
                  label={label(id)}
                  first={i === 0}
                  last={i === ids.length - 1}
                  onNudge={(d) => nudge(id, d)}
                >
                  {render(id)}
                </SortableRow>
              ))}
            </ol>
          </SortableContext>
        </DndContext>
        <Card tone="strong" className="flex flex-col gap-3 self-start">
          <p className="eyebrow text-muted">How the warm-up works</p>
          <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-sm">
            <li>Rank 4 fonts</li>
            <li>Rank 4 color schemes</li>
            <li>A few “this or that” questions</li>
            <li>All 16 combinations, in order</li>
          </ol>
          <p className="text-[13px] text-muted">{aside}</p>
        </Card>
      </div>
    </div>
  );
}

function SortableRow({
  id,
  rank,
  label,
  first,
  last,
  onNudge,
  children,
}: {
  id: string;
  rank: number;
  label: string;
  first: boolean;
  last: boolean;
  onNudge: (d: -1 | 1) => void;
  children: ReactNode;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id,
  });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'glass-row flex flex-wrap items-center gap-2 py-2 pr-2 pl-1 sm:flex-nowrap',
        isDragging && 'relative z-10 border-action bg-surface shadow-glass',
      )}
    >
      <button
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        className="flex min-h-11 w-8 shrink-0 cursor-grab touch-none items-center justify-center rounded-[10px] text-muted hover:bg-glass-strong active:cursor-grabbing"
        aria-label={`Drag ${label}, ranked ${rank}`}
      >
        <GripVertical className="h-5 w-5" aria-hidden />
      </button>
      <span
        className="w-6 shrink-0 text-right font-mono text-[15px] font-semibold tabular-nums text-plum-deep"
        aria-label={`Rank ${rank}`}
      >
        {rank}
      </span>
      <div className="min-w-0 flex-1">{children}</div>
      <span className="flex shrink-0 flex-col">
        <button
          className="flex h-5.5 w-9 items-center justify-center rounded-md text-muted hover:bg-glass-strong disabled:opacity-30"
          disabled={first}
          onClick={() => onNudge(-1)}
          aria-label={`Move ${label} up`}
        >
          <ChevronUp className="h-4 w-4" aria-hidden />
        </button>
        <button
          className="flex h-5.5 w-9 items-center justify-center rounded-md text-muted hover:bg-glass-strong disabled:opacity-30"
          disabled={last}
          onClick={() => onNudge(1)}
          aria-label={`Move ${label} down`}
        >
          <ChevronDown className="h-4 w-4" aria-hidden />
        </button>
      </span>
    </li>
  );
}

export function FontRow({ id }: { id: FontId }) {
  const f = fontOf(id);
  return (
    <div data-font={id} className="flex items-center gap-4 py-1">
      <span
        className="hidden w-16 shrink-0 font-display text-[36px] leading-none font-semibold tracking-[-0.02em] sm:block"
        aria-hidden
      >
        Aa
      </span>
      <div className="min-w-0">
        <p className="font-display text-[18px] leading-tight font-semibold tracking-[-0.01em]">
          The smart way to couples match.
        </p>
        <p className="mt-0.5 text-sm text-muted">
          <span className="font-semibold text-text">{f.name}</span> · {f.faces}. {f.blurb}
        </p>
        <p className="mt-0.5 font-mono text-xs text-muted">#1 UCSF · 34 mi · 0123456789</p>
      </div>
    </div>
  );
}

export function PaletteRow({ id, font }: { id: PaletteId; font: FontId }) {
  const pal = paletteOf(id);
  return (
    <div className="flex flex-wrap items-center gap-4 py-1">
      <div className="min-w-0 flex-[1_1_12rem]">
        <p className="font-semibold">{pal.name}</p>
        <p className="text-sm text-muted">{pal.blurb}</p>
        <span
          data-palette={id}
          className="mt-2 flex h-7 w-44 overflow-hidden rounded-[8px] border border-border"
          aria-hidden
        >
          <i className="flex-1 bg-bg" />
          <i className="flex-1 bg-partner-1" />
          <i className="flex-1 bg-partner-2" />
          <i className="flex-1 bg-action" />
        </span>
      </div>
      <LookPreview look={{ font, palette: id }} size="sm" className="w-full max-w-[250px] sm:w-[250px]" />
    </div>
  );
}
