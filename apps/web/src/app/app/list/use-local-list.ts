'use client';
import type { CoupleData, StoredSettings } from '@pairwise/db';
import { useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_LIST_ORDER, type ListOrder } from '@/lib/final-list';

type Pin = CoupleData['pins'][number];

/** List settings changed on this page, shown at once (the server copy catches up on revalidate). */
export type LocalSettings = {
  included?: string[];
  removed?: string[];
  unlocked?: boolean;
  length?: number;
  order?: ListOrder;
};

/**
 * The couple's data as the final list should see it right now: the server copy, plus settings
 * and moves made on this page that the server doesn't have yet.
 *
 * Local changes only bridge the gap until the server copy arrives (bug log #23). Once no save
 * is in flight, a new server copy wins, so a partner's changes show up here too. Wrap every
 * save in `tracked` so a refresh mid-save can't undo what's on screen.
 */
export function useLocalList(data: CoupleData, storedLength: number) {
  const [localPins, setLocalPins] = useState<Pin[]>([]);
  const [local, setLocal] = useState<LocalSettings>({});
  const stored = useMemo(() => (data.couple.settings ?? {}) as StoredSettings, [data.couple.settings]);
  const settings = useMemo<StoredSettings>(
    () => ({
      ...stored,
      listLength: local.length ?? stored.listLength ?? storedLength,
      includedPairs: local.included ?? stored.includedPairs ?? [],
      removedPairs: local.removed ?? stored.removedPairs ?? [],
      noMatchUnlocked: local.unlocked ?? !!stored.noMatchUnlocked,
      listOrder: local.order ?? stored.listOrder ?? DEFAULT_LIST_ORDER,
    }),
    [stored, local, storedLength],
  );
  const merged = useMemo(() => {
    const ids = new Set(data.pins.map((p) => p.id));
    return {
      ...data,
      couple: { ...data.couple, settings: settings as never },
      pins: [...data.pins, ...localPins.filter((p) => !ids.has(p.id))],
    };
  }, [data, localPins, settings]);

  const pendingSaves = useRef(0);
  async function tracked<T>(work: Promise<T>): Promise<T> {
    pendingSaves.current++;
    try {
      return await work;
    } finally {
      pendingSaves.current--;
    }
  }
  // The list-length slider saves 500 ms after it stops moving. It counts as a pending save from
  // the first move, so a refresh can't snap it back mid-drag.
  const lengthTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  function saveLengthSoon(length: number, save: (length: number) => Promise<unknown>) {
    setLocal((l) => ({ ...l, length }));
    if (lengthTimer.current) clearTimeout(lengthTimer.current);
    else pendingSaves.current++;
    lengthTimer.current = setTimeout(() => {
      lengthTimer.current = null;
      void save(length).finally(() => pendingSaves.current--);
    }, 500);
  }
  useEffect(() => {
    if (pendingSaves.current === 0) setLocal({});
  }, [data.couple.settings]);

  // A move saved here stays until the server copy has it; one the server no longer has (undone
  // or resolved elsewhere) goes, once it's had time to arrive.
  const pinAddedAt = useRef(new Map<string, number>());
  useEffect(() => {
    const server = new Set(data.pins.map((p) => p.id));
    setLocalPins((xs) =>
      xs.filter((p) => !server.has(p.id) && Date.now() - (pinAddedAt.current.get(p.id) ?? 0) < 15_000),
    );
  }, [data.pins]);
  /** Show a move saved here before the server copy has it. Called after a save, never during render. */
  function addLocalPin(pin: Pin) {
    pinAddedAt.current.set(pin.id, Date.now());
    setLocalPins((xs) => [...xs, pin]);
  }
  function dropLocalPin(id: string) {
    setLocalPins((xs) => xs.filter((p) => p.id !== id));
  }

  return { settings, merged, setLocal, tracked, saveLengthSoon, addLocalPin, dropLocalPin };
}
