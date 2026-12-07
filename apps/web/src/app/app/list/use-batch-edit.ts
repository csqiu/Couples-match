'use client';
import type { StoredSettings } from '@pairwise/db';
import { useMemo, type Dispatch, type SetStateAction } from 'react';
import { useToast } from '@/components/ui/toast';
import type { BatchItem } from '@/lib/batch-filter';
import { RANK_LIMIT, type AvailablePair, type FinalList, type ListRow } from '@/lib/final-list';
import { putBackOnList, removeFromList } from './actions';
import type { LocalSettings } from './use-local-list';

/**
 * "Filter and edit": every pair (on the list or not) as a batch item, and taking pairs off the
 * list or putting them back, several at once. Changes show at once through `setLocal` and save
 * through `tracked` (see useLocalList).
 */
export function useBatchEdit({
  result,
  rows,
  settings,
  setLocal,
  tracked,
}: {
  result: FinalList | null;
  rows: ListRow[];
  settings: StoredSettings;
  setLocal: Dispatch<SetStateAction<LocalSettings>>;
  tracked: <T>(work: Promise<T>) => Promise<T>;
}) {
  const toast = useToast();
  const batchItems = useMemo<BatchItem[]>(() => {
    if (!result) return [];
    const held = new Set(result.held ? [...result.held.programs[0], ...result.held.programs[1]].map((p) => p.id) : []);
    const heldPair = (pair: AvailablePair) => held.has(pair.sides[0].id) || held.has(pair.sides[1].id);
    return [
      ...rows
        .filter((r) => r.band !== 'no_match')
        .map((r): BatchItem => ({
          pairId: r.pairId,
          pair: r.pair,
          distanceMi: r.distanceMi,
          rank: r.rank,
          status: r.added ? 'added' : 'on',
        })),
      ...result.available.map((a): BatchItem => ({
        pairId: a.pairId,
        pair: a.pair,
        distanceMi: a.distanceMi,
        rank: null,
        status: a.removed ? 'removed' : heldPair(a) ? 'held' : 'cut',
      })),
    ];
  }, [result, rows]);

  async function batchRemove(items: BatchItem[], undoable = true) {
    if (!result) return;
    const remove = items.filter((i) => i.status === 'on').map((i) => i.pairId);
    const unInclude = items.filter((i) => i.status === 'added').map((i) => i.pairId);
    const before = {
      target: result.target,
      removed: settings.removedPairs ?? [],
      included: settings.includedPairs ?? [],
    };
    const length = Math.max(1, result.target - remove.length);
    // Shown at once; the server copy catches up.
    setLocal((l) => ({
      ...l,
      removed: [...new Set([...before.removed, ...remove])],
      included: before.included.filter((id) => !unInclude.includes(id) && !remove.includes(id)),
      length,
    }));
    const res = await tracked(removeFromList({ remove, unInclude, length }));
    if (res.error) return toast({ message: `Couldn’t save: ${res.error}` });
    if (!undoable) return;
    toast({
      message: `Took ${items.length} pair${items.length === 1 ? '' : 's'} off the list.`,
      action: {
        label: 'Undo',
        onClick: async () => {
          setLocal((l) => ({ ...l, removed: before.removed, included: before.included, length: before.target }));
          const back = await tracked(putBackOnList({ restore: remove, include: unInclude, length: before.target }));
          if (back.error) toast({ message: `Couldn’t undo: ${back.error}` });
        },
      },
    });
  }

  async function batchPutBack(items: BatchItem[]) {
    if (!result) return;
    const restore = items.filter((i) => i.status === 'removed').map((i) => i.pairId);
    const include = items.filter((i) => i.status !== 'removed').map((i) => i.pairId);
    const length = Math.min(RANK_LIMIT, result.target + restore.length);
    setLocal((l) => ({
      ...l,
      removed: (settings.removedPairs ?? []).filter((id) => !restore.includes(id)),
      included: [...new Set([...(settings.includedPairs ?? []), ...include])],
      length,
    }));
    const res = await tracked(putBackOnList({ restore, include, length }));
    toast({
      message: res.error
        ? `Couldn’t save: ${res.error}`
        : `Added ${items.length} pair${items.length === 1 ? '' : 's'} to your list.`,
    });
  }

  return { batchItems, batchRemove, batchPutBack };
}
