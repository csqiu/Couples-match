'use client';
import { useDraggable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { PairNames } from '@/components/pair';
import { BandBadge } from '@/components/proximity';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/field';
import { cn } from '@/lib/cn';
import type { AvailablePair } from '@/lib/final-list';

const PANEL_SHOWN = 50;

/**
 * "Not on your list": every pair where both match that isn't on the list, searchable,
 * draggable onto it, or added one at a time or several at once.
 */
export function AvailablePanel({
  pairs,
  names,
  onAdd,
}: {
  pairs: AvailablePair[];
  names: [string, string];
  onAdd: (pairIds: string[]) => Promise<void>;
}) {
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const hits = words.length
    ? pairs.filter((p) => {
        const text =
          `${p.sides[0].name} ${p.sides[0].short} ${p.sides[0].place} ${p.sides[1].name} ${p.sides[1].short} ${p.sides[1].place}`.toLowerCase();
        return words.every((w) => text.includes(w));
      })
    : pairs;
  // Only pairs still here count (one added elsewhere drops out of the selection).
  const chosen = pairs.filter((p) => picked.has(p.pairId));
  const allHit = hits.length > 0 && hits.every((p) => picked.has(p.pairId));
  const toggle = (id: string) =>
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  async function add(ids: string[]) {
    setBusy(true);
    await onAdd(ids);
    setBusy(false);
    setPicked((s) => new Set([...s].filter((id) => !ids.includes(id))));
  }
  return (
    <Card className="p-4 sm:p-4" data-testid="available">
      <h2 className="small-title">Not on your list</h2>
      <p className="mt-0.5 text-xs text-muted">
        {pairs.length} other pair{pairs.length === 1 ? '' : 's'}, best first. Drag one onto the list, add it, or tick
        several and add them together.
      </p>
      <div className="relative mt-2">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted"
          aria-hidden
        />
        <Input
          aria-label="Search pairs not on your list"
          placeholder="Search programs or cities"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="pl-9"
        />
      </div>
      {hits.length ? (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <label className="flex min-h-9 items-center gap-2 px-1 text-xs font-medium text-muted">
            <input
              type="checkbox"
              className="h-4 w-4 accent-[var(--action)]"
              checked={allHit}
              ref={(el) => {
                if (el) el.indeterminate = !allHit && hits.some((p) => picked.has(p.pairId));
              }}
              onChange={() =>
                setPicked((s) => {
                  const n = new Set(s);
                  for (const p of hits) {
                    if (allHit) n.delete(p.pairId);
                    else n.add(p.pairId);
                  }
                  return n;
                })
              }
            />
            Select all {hits.length}
            {words.length ? ' found' : ''}
          </label>
          <Button
            size="sm"
            disabled={!chosen.length || busy}
            onClick={() => void add(chosen.map((p) => p.pairId))}
            data-testid="add-selected"
          >
            <Plus className="h-4 w-4" aria-hidden /> {busy ? 'Adding…' : `Add ${chosen.length || ''} to the List`}
          </Button>
        </div>
      ) : null}
      <ul className="mt-1 flex max-h-96 flex-col gap-1 overflow-y-auto pr-1">
        {hits.slice(0, PANEL_SHOWN).map((p) => (
          <AvailableItem
            key={p.pairId}
            pair={p}
            names={names}
            checked={picked.has(p.pairId)}
            onCheck={() => toggle(p.pairId)}
            onAdd={() => void add([p.pairId])}
          />
        ))}
        {hits.length === 0 ? (
          <li className="px-1 py-2 text-xs text-muted">
            {pairs.length ? 'No pairs match that search.' : 'Every pair is already on your list.'}
          </li>
        ) : null}
      </ul>
      {hits.length > PANEL_SHOWN ? (
        <p className="mt-1 text-xs text-muted">
          Showing {PANEL_SHOWN} of {hits.length}. Search to narrow it down
          {chosen.length ? '; “Select all” includes the ones not shown' : ''}.
        </p>
      ) : null}
    </Card>
  );
}

function AvailableItem({
  pair,
  names,
  checked,
  onCheck,
  onAdd,
}: {
  pair: AvailablePair;
  names: [string, string];
  checked: boolean;
  onCheck: () => void;
  onAdd: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: `avail:${pair.pairId}` });
  const label = `${names[0]}: ${pair.sides[0].name}; ${names[1]}: ${pair.sides[1].name}`;
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform) }}
      className={cn(
        'glass-row flex items-center gap-1 rounded-[12px] px-1 py-1',
        checked && 'border-action bg-action-soft',
        isDragging && 'relative z-20 border-action bg-surface shadow-glass',
      )}
    >
      <input
        type="checkbox"
        className="ml-1 h-4 w-4 shrink-0 accent-[var(--action)]"
        checked={checked}
        onChange={onCheck}
        aria-label={`Select ${label}`}
      />
      <button
        {...attributes}
        {...listeners}
        className="flex min-h-9 min-w-6 cursor-grab touch-none items-center justify-center rounded-[10px] text-muted hover:bg-glass-strong"
        aria-label={`Drag onto the list: ${label}`}
      >
        <GripVertical className="h-4 w-4" aria-hidden />
      </button>
      <span className="min-w-0 flex-1">
        <PairNames pair={pair.pair} />
        {pair.removed ? <span className="block text-[11px] text-muted">removed by you</span> : null}
      </span>
      {/* Just the distance: the sidebar is narrow, and a band label leaves the names no room. */}
      <BandBadge band={pair.band} bandLabel={pair.bandLabel} distanceMi={pair.distanceMi} compact="always" />
      <button
        onClick={onAdd}
        className="flex min-h-9 min-w-9 items-center justify-center rounded-[10px] text-muted hover:bg-glass-strong hover:text-text"
        aria-label={`Add to the list: ${label}`}
      >
        <Plus className="h-4 w-4" aria-hidden />
      </button>
    </li>
  );
}
