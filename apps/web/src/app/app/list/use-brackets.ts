'use client';
import type { DragOverEvent, DragStartEvent } from '@dnd-kit/core';
import { arrayMove } from '@dnd-kit/sortable';
import { useMemo, useRef, useState } from 'react';
import type { FinalList, ListRow } from '@/lib/final-list';
import { holdsFor, indexTies, type Holds } from '@/lib/list-ties';

// Relationship brackets: from the row whose details are open, or the row being dragged, to
// the nearest rows that must stay above and below it. While dragging they follow the row
// to where it would land, and turn amber once it crosses one.
export function useBrackets(rows: ListRow[], result: FinalList | null) {
  const [picked, setPicked] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ id: string; over: string } | null>(null);
  const listBox = useRef<HTMLDivElement>(null);
  const ties = useMemo(() => (result ? indexTies(result.ties) : null), [result]);
  const ids = useMemo(() => rows.map((r) => r.pairId), [rows]);
  const projected = useMemo(() => {
    if (!drag) return ids;
    const from = ids.indexOf(drag.id);
    const to = ids.indexOf(drag.over);
    return from < 0 || to < 0 ? ids : arrayMove(ids, from, to);
  }, [ids, drag]);
  const focus = drag?.id ?? (picked && ids.includes(picked) ? picked : null);
  const holds = useMemo<Holds>(
    () => (ties && focus ? holdsFor(ties, projected, focus) : { above: null, below: null }),
    [ties, projected, focus],
  );
  const rankOf = useMemo(() => {
    const pos = new Map(projected.map((id, i) => [id, i + 1]));
    return (id: string) => pos.get(id) ?? 0;
  }, [projected]);
  const labelOf = useMemo(() => {
    const byId = new Map(rows.map((r) => [r.pairId, `${r.sides[0].short} + ${r.sides[1].short}`]));
    return (id: string) => byId.get(id) ?? '';
  }, [rows]);
  // The rows the focused row can pass without changing where the couple matches, and
  // whether the row being dragged is still among them (DECISIONS.md #167).
  const freeIds = useMemo(() => {
    const at = focus ? ids.indexOf(focus) : -1;
    if (at < 0) return new Set<string>();
    const [up, down] = rows[at].free;
    return new Set(ids.slice(at - up, at + down + 1).filter((id) => id !== focus));
  }, [rows, ids, focus]);
  const dragFree = !!drag && drag.over !== drag.id && freeIds.has(drag.over);
  const crossing = drag ? (['above', 'below'] as const).map((k) => holds[k]).find((h) => h?.crossed) : undefined;
  function onDragStart(e: DragStartEvent) {
    const id = String(e.active.id);
    if (!id.startsWith('avail:')) setDrag({ id, over: id });
  }
  function onDragOver(e: DragOverEvent) {
    const over = e.over ? String(e.over.id) : null;
    if (over && over !== 'list-end') setDrag((d) => (d && d.over !== over ? { ...d, over } : d));
  }

  return {
    listBox,
    ids,
    drag,
    setDrag,
    setPicked,
    focus,
    holds,
    rankOf,
    labelOf,
    crossing,
    freeIds,
    dragFree,
    onDragStart,
    onDragOver,
  };
}
