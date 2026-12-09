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
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import type { CoupleData } from '@pairwise/db';
import type { MatchType } from '@pairwise/engine';
import { Fragment, useEffect, useId, useMemo, useRef, useState } from 'react';
import { EngineError } from '@/components/engine-error';
import { FloatingCoffee, FloatingStack } from '@/components/coffee-button';
import { useToast } from '@/components/ui/toast';
import { cn } from '@/lib/cn';
import { toCsv } from '@/lib/csv-export';
import { checklistFor, feesFor, RANK_LIMIT, type MoveResult } from '@/lib/final-list';
import { useEngine, useFinalList } from '@/lib/use-analysis';
import {
  addDragPin,
  releaseHeldPrograms,
  removePin,
  saveVersion,
  setIncluded,
  setListLength,
  setListOrder,
  setNoMatchUnlocked,
} from './actions';
import { BatchPanel } from './batch-panel';
import { Brackets, FreeText, HoldsText } from './brackets';
import { allReachable, simulate, SimulatorPanel, type Scenario } from './simulator';
import { AvailablePanel } from './available-panel';
import { BandCounts, ColumnHeader, ListEnd, Row } from './list-rows';
import { ListToolbar } from './list-toolbar';
import { ClashNotice, HeldNotice, OverLimitBadge } from './notices';
import { ChecklistCard, FeesCard, ListSettingsCard, TradesCard } from './side-cards';
import { useBatchEdit } from './use-batch-edit';
import { useBrackets } from './use-brackets';
import { useLocalList } from './use-local-list';

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  URL.revokeObjectURL(url);
}

export function ListView({
  data,
  names,
  hideTierOf,
  matchType,
  storedLength,
  nextVersion,
}: {
  data: CoupleData;
  names: [string, string];
  /** The partner whose tiers are private to me, if any. */
  hideTierOf: 0 | 1 | null;
  matchType: MatchType;
  storedLength: number;
  /** The number saving now would give, e.g. "3.2". */
  nextVersion: string | null;
}) {
  const { settings, merged, setLocal, tracked, saveLengthSoon, addLocalPin, dropLocalPin } = useLocalList(
    data,
    storedLength,
  );
  const opts = useMemo(() => ({ names, matchType }), [names, matchType]);
  const { result, busy, error, retry } = useFinalList(merged, opts);
  const call = useEngine();
  const toast = useToast();
  const dndId = useId();

  /** A move that clashes with a rule: kept where it was dropped, with Undo or Resolve (bug log #20). */
  const [clash, setClash] = useState<{
    pinId: string;
    pairId: string;
    added: boolean;
    before?: string[];
    parts: Extract<MoveResult, { ok: false }>['parts'];
  } | null>(null);
  const [coffee, setCoffee] = useState(false); // the coffee button, floated after a CSV export

  /**
   * The order shown while a move is being checked, saved and recalculated (bug log #20). Without
   * it the dropped row animates back to where it was, then jumps when the new list arrives. It
   * also holds the old order the moment Undo is pressed, so the row glides back at once.
   */
  const [shown, setShown] = useState<{ ids: string[]; settle: boolean } | null>(null);
  const engineRows = useMemo(() => result?.rows ?? [], [result]);
  const rows = useMemo(() => {
    if (!shown) return engineRows;
    const byId = new Map(engineRows.map((r) => [r.pairId, r]));
    const ordered = shown.ids.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : []));
    const rest = engineRows.filter((r) => !shown.ids.includes(r.pairId));
    return [...ordered, ...rest].map((r, i) => (r.rank === i + 1 ? r : { ...r, rank: i + 1 }));
  }, [engineRows, shown]);
  // Once the saved change is in a freshly calculated list, that list takes over again.
  const shownResult = useRef(result);
  useEffect(() => {
    if (shown?.settle && result !== shownResult.current && !busy) setShown(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result, busy]);
  /** Show `ids` now; let the next freshly calculated list replace it once `settle` is set. */
  function showOrder(ids: string[], settle = false) {
    shownResult.current = result;
    setShown({ ids, settle });
  }
  const n = result?.length ?? 0; // rows that count (first RANK_LIMIT)
  const over = Math.max(0, rows.length - RANK_LIMIT);
  const fees = useMemo(() => (result ? feesFor(result.rows, n) : null), [result, n]);
  // "Filter and edit": batch removal from the list, or putting pairs back.
  const [batch, setBatch] = useState(false);
  const { batchItems, batchRemove, batchPutBack } = useBatchEdit({ result, rows, settings, setLocal, tracked });

  // "Try an outcome": the programs each partner could get into, and where the couple would match.
  const [scenario, setScenario] = useState<Scenario | null>(null);
  const simRows = useMemo(() => rows.slice(0, n), [rows, n]);
  const sim = useMemo(() => (scenario ? simulate(simRows, scenario) : null), [simRows, scenario]);
  const checklist = useMemo(
    () => (result ? checklistFor(result.rows, n, names, result.hasCycles) : []),
    [result, n, names],
  );

  const {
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
  } = useBrackets(rows, result);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  async function savePin(
    higher: string,
    lower: string,
    moved: 'higher' | 'lower',
    quiet = false,
    before?: string[],
    note = 'Moved. Saved as your ordering.',
  ): Promise<string | null> {
    const res = await addDragPin(higher, lower, moved);
    if (res.error || !res.id) {
      toast({ message: `Couldn’t save: ${res.error}` });
      setShown(null); // nothing saved: back to the list as it is
      return null;
    }
    const id = res.id;
    addLocalPin({
      id,
      higher_pair: higher,
      lower_pair: lower,
      source: 'manual_drag',
      comparison_id: null,
      moved_pair: moved,
    });
    // The list will be recalculated with this move in it; let that copy take over when it lands.
    setShown((cur) => (cur ? { ...cur, settle: true } : cur));
    if (quiet) return id;
    toast({
      message: note,
      action: {
        label: 'Undo',
        onClick: async () => {
          // Glide back at once; the list recalculated without the move takes over when it lands.
          if (before) showOrder(before, true);
          dropLocalPin(id);
          await removePin(id);
        },
      },
    });
    return id;
  }

  /** The move goes against a rule: keep it where it was dropped and say so, with Undo and Resolve. */
  async function keepClashing(
    higher: string,
    lower: string,
    moved: 'higher' | 'lower',
    res: Extract<MoveResult, { ok: false }>,
    include?: string,
    before?: string[],
  ) {
    if (include) await includePair(include, true);
    const pinId = await savePin(higher, lower, moved, true, before);
    if (pinId)
      setClash({ pinId, pairId: moved === 'higher' ? higher : lower, added: !!include, before, parts: res.parts });
  }

  async function undoClash() {
    const c = clash;
    if (!c) return;
    setClash(null);
    // Glide back to where it came from right away, then let the recalculated list take over.
    if (c.before) showOrder(c.before, true);
    dropLocalPin(c.pinId);
    await removePin(c.pinId);
    if (c.added) await includePair(c.pairId, false);
  }

  async function includePair(pairId: string, on: boolean) {
    const ids = new Set(settings.includedPairs ?? []);
    if (on) ids.add(pairId);
    else ids.delete(pairId);
    setLocal((l) => ({ ...l, included: [...ids] }));
    const res = await tracked(setIncluded(pairId, on));
    if (res.error) toast({ message: `Couldn’t save: ${res.error}` });
  }

  /** A pair from "Not on your list" dropped onto a row: it goes on the list, just above that row. */
  async function addAt(pairId: string, targetId: string | null) {
    const target = targetId ? rows.find((r) => r.pairId === targetId) : null;
    if (!target || target.locked) {
      await includePair(pairId, true); // dropped at the end: it joins in its own place
      return toast({ message: 'Added to your list.' });
    }
    const check = await call({
      kind: 'move',
      data: merged,
      moving: pairId,
      target: target.pairId,
      names,
      moved: 'higher',
    });
    if (!check.ok) return keepClashing(pairId, target.pairId, 'higher', check, pairId);
    await includePair(pairId, true);
    await savePin(pairId, target.pairId, 'higher');
  }

  async function onDragEnd(e: DragEndEvent) {
    setDrag(null);
    if (!result || !e.over || e.active.id === e.over.id) return;
    const activeId = String(e.active.id);
    const overId = String(e.over.id);
    if (activeId.startsWith('avail:')) return addAt(activeId.slice(6), overId === 'list-end' ? null : overId);
    if (overId === 'list-end') return;
    const from = rows.findIndex((r) => r.pairId === activeId);
    const to = rows.findIndex((r) => r.pairId === overId);
    if (from < 0 || to < 0) return;
    if (rows[to].locked)
      return toast({ message: 'No Match rows are locked at the end. Unlock them to move rows among them.' });
    // Dropped above the row it's over (moving up) or below it (moving down).
    const up = to < from;
    const [higher, lower] = up ? [activeId, overId] : [overId, activeId];
    const moved = up ? 'higher' : 'lower';
    // The row stays where it was dropped while the move is checked and saved.
    const before = rows.map((r) => r.pairId);
    showOrder(arrayMove(before, from, to));
    const check = await call({ kind: 'move', data: merged, moving: higher, target: lower, names, moved });
    // Within the rows it can pass freely, the move changes nothing about the match.
    const [freeUp, freeDown] = rows[from].free;
    const isFree = up ? from - to <= freeUp : to - from <= freeDown;
    const note = isFree
      ? 'Moved. This doesn’t change where you match.'
      : check.ok && check.replaces
        ? 'Moved. This replaces an earlier move of yours.'
        : undefined;
    if (check.ok) await savePin(higher, lower, moved, false, before, note);
    else await keepClashing(higher, lower, moved, check, undefined, before);
  }

  if (!result)
    return error ? (
      <EngineError error={error} onRetry={retry} />
    ) : (
      <div className="glass h-96 animate-pulse" aria-label="Loading" />
    );
  if (!result.rows.length) {
    return (
      <div className="glass p-10 text-center text-sm text-muted">
        Your list appears here once you’ve both ranked programs.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {error ? <EngineError error={error} onRetry={retry} stale /> : null}
      <ListToolbar
        nextVersion={nextVersion}
        onSave={async (name, note) => {
          const res = await saveVersion(name, note, result.target);
          toast({ message: res.error ? res.error : `Saved as ${res.label ?? 'a new version'}.` });
          return !res.error;
        }}
        batchOpen={batch}
        onToggleBatch={() => setBatch(!batch)}
        tryingOutcome={!!scenario}
        onToggleOutcome={() => setScenario(scenario ? null : allReachable(result.programs))}
        onCsv={() => {
          download(
            `couples-list-${new Date().toISOString().slice(0, 10)}.csv`,
            toCsv(rows.slice(0, RANK_LIMIT), names),
          );
          setCoffee(true);
        }}
      />

      {batch ? (
        <BatchPanel
          items={batchItems}
          programs={result.programs}
          names={names}
          hideTierOf={hideTierOf}
          onRemove={(items) => batchRemove(items)}
          onPutBack={batchPutBack}
          onClose={() => setBatch(false)}
        />
      ) : null}

      {scenario ? (
        <SimulatorPanel
          programs={result.programs}
          names={names}
          rows={simRows}
          scenario={scenario}
          onChange={setScenario}
          onClose={() => setScenario(null)}
        />
      ) : null}

      <DndContext
        id={dndId}
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragCancel={() => setDrag(null)}
        onDragEnd={onDragEnd}
      >
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <section aria-label="Ranked pairs" className={cn('glass min-w-0 p-2 sm:p-3', busy && 'opacity-70')}>
            <BandCounts rows={rows} />
            <ColumnHeader names={names} />
            <SortableContext items={ids} strategy={verticalListSortingStrategy}>
              <div ref={listBox} className="relative pl-5 sm:pl-6">
                <Brackets container={listBox} focus={focus} holds={holds} rankOf={rankOf} names={names} />
                <p className="sr-only" aria-live="polite">
                  {crossing
                    ? `Crossing rank ${rankOf(crossing.id)}, ${labelOf(crossing.id)}. Dropping here clashes with something you set.`
                    : dragFree
                      ? 'Dropping here doesn’t change where you match.'
                      : ''}
                </p>
                <ol className="flex flex-col gap-1" data-testid="final-list">
                  {rows.map((r) => (
                    <Fragment key={r.pairId}>
                      {r.rank === RANK_LIMIT + 1 ? (
                        <li
                          role="separator"
                          className="my-1 flex items-center gap-2 text-xs font-medium text-warn"
                          data-testid="limit-line"
                        >
                          <span className="h-px flex-1 bg-warn" aria-hidden />
                          NRMP limit: rows below #{RANK_LIMIT} won’t be submitted
                          <span className="h-px flex-1 bg-warn" aria-hidden />
                        </li>
                      ) : null}
                      <Row
                        row={r}
                        reach={sim ? (sim.reach[r.rank - 1] ?? 'out') : undefined}
                        overLimit={r.rank > RANK_LIMIT}
                        names={names}
                        hideTierOf={hideTierOf}
                        total={rows.length}
                        onRemove={r.added ? () => void includePair(r.pairId, false) : undefined}
                        onPicked={(on) => setPicked((cur) => (on ? r.pairId : cur === r.pairId ? null : cur))}
                        focused={r.pairId === focus && !drag}
                        free={freeIds.has(r.pairId)}
                        dragNote={r.pairId === drag?.id && dragFree ? 'Same match either way' : null}
                        holds={
                          r.pairId === focus && !drag ? (
                            <>
                              <HoldsText holds={holds} rankOf={rankOf} labelOf={labelOf} names={names} />
                              <FreeText free={r.free} />
                            </>
                          ) : null
                        }
                      />
                    </Fragment>
                  ))}
                </ol>
              </div>
            </SortableContext>
            <ListEnd />
          </section>

          <aside className="flex min-w-0 flex-col gap-4">
            <ListSettingsCard
              result={result}
              rowCount={rows.length}
              names={names}
              onLength={(v) => saveLengthSoon(v, setListLength)}
              onOrder={async (order) => {
                setLocal((l) => ({ ...l, order }));
                const res = await tracked(setListOrder(order));
                if (res.error) toast({ message: `Couldn’t save: ${res.error}` });
              }}
              onNoMatchLocked={async (locked) => {
                setLocal((l) => ({ ...l, unlocked: !locked }));
                const res = await tracked(setNoMatchUnlocked(!locked));
                if (res.error) toast({ message: `Couldn’t save: ${res.error}` });
              }}
            />

            {result.held ? (
              <HeldNotice
                held={result.held}
                names={names}
                onRelease={async () => {
                  const res = await tracked(releaseHeldPrograms());
                  toast({
                    message: res.error
                      ? `Couldn’t save: ${res.error}`
                      : 'Brought them in. They’re placed by your answers and rules.',
                  });
                }}
              />
            ) : null}
            <AvailablePanel
              pairs={result.available}
              names={names}
              // Same as "Put back" in Filter and edit: a pair you removed gets its room back.
              onAdd={(ids) => batchPutBack(batchItems.filter((i) => ids.includes(i.pairId)))}
            />

            {fees ? <FeesCard fees={fees} names={names} /> : null}

            <ChecklistCard checklist={checklist} />

            {result.trades.length ? <TradesCard trades={result.trades} names={names} /> : null}
          </aside>
        </div>
      </DndContext>

      <FloatingStack>
        {coffee ? <FloatingCoffee docked onClose={() => setCoffee(false)} /> : null}
        <ClashNotice
          clash={clash}
          unresolved={result.hasCycles}
          names={names}
          onUndo={() => void undoClash()}
          onClose={() => setClash(null)}
        />
      </FloatingStack>

      <OverLimitBadge count={rows.length} over={over} />
    </div>
  );
}
