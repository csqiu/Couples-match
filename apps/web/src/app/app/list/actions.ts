'use server';
import type { StoredSettings } from '@pairwise/db';
import { NRMP_RULES } from '@pairwise/engine';
import { revalidatePath } from 'next/cache';
import { requireCouple } from '@/lib/context';
import { versionLabel } from '@/lib/lists';
import { updateCoupleSettings } from '@/lib/couple-settings';
import { serverFinalList } from '@/lib/server-list';
import { geocode } from '@/lib/geocoder';
import { createClient } from '@/lib/supabase/server';

type Result = { error?: string; id?: string; label?: string };

/**
 * A manual drag the hard rules allow: saved as an ordering the couple asserted, with
 * which pair they moved so the engine puts it exactly where it was dropped.
 */
export async function addDragPin(higher: string, lower: string, moved: 'higher' | 'lower' = 'higher'): Promise<Result> {
  const ctx = await requireCouple();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('pins')
    .insert({
      couple_id: ctx.couple.id,
      higher_pair: higher,
      lower_pair: lower,
      source: 'manual_drag',
      moved_pair: moved === 'lower' ? 'lower' : 'higher',
      created_by: ctx.user.id,
    })
    .select('id')
    .single();
  if (error) return { error: error.message };
  revalidatePath('/app', 'layout');
  return { id: data.id };
}

export async function removePin(id: string): Promise<Result> {
  const ctx = await requireCouple();
  const supabase = await createClient();
  const { error } = await supabase.from('pins').delete().eq('id', id).eq('couple_id', ctx.couple.id);
  if (error) return { error: error.message };
  revalidatePath('/app', 'layout');
  return {};
}

const updateSettings = updateCoupleSettings;

export async function setListLength(length: number): Promise<Result> {
  const n = Math.max(1, Math.min(NRMP_RULES.maxRanksPerPartner, Math.round(length)));
  return updateSettings((s) => ({ ...s, listLength: n }));
}

/** Pairs added to the final list by hand (from "Not on your list"), or taken off again. */
export async function setIncluded(pairId: string, included: boolean): Promise<Result> {
  if (!/^[^|]+\|[^|]+$/.test(pairId)) return { error: 'Unknown pair.' };
  return updateSettings((s) => {
    const ids = new Set(s.includedPairs ?? []);
    if (included) ids.add(pairId);
    else ids.delete(pairId);
    return { ...s, includedPairs: [...ids] };
  });
}

/** How the final list is shown: tidied by a reading key, or the engine's own order. */
export async function setListOrder(order: NonNullable<StoredSettings['listOrder']>): Promise<Result> {
  if (!['partner1', 'partner2', 'balanced', 'engine'].includes(order)) return { error: 'Unknown order.' };
  return updateSettings((s) => ({ ...s, listOrder: order }));
}

const PAIR_ID = /^[^|]+\|[^|]+$/;
const pairIds = (ids: string[]) => [...new Set(ids)].filter((id) => PAIR_ID.test(id)).slice(0, 2000);
const listLength = (n: number) => Math.max(1, Math.min(NRMP_RULES.maxRanksPerPartner, Math.round(n)));

/**
 * Batch edit: takes pairs off the final list. `remove` stay off until put back (they wait in
 * "Not on your list"); `unInclude` were added by hand and simply stop being added. `length`
 * is the new length setting, shorter by the rows removed, so no other pair moves up to
 * fill their places.
 */
export async function removeFromList(change: {
  remove: string[];
  unInclude: string[];
  length: number;
}): Promise<Result> {
  const remove = pairIds(change.remove);
  const unInclude = new Set(pairIds(change.unInclude));
  return updateSettings((s) => ({
    ...s,
    removedPairs: [...new Set([...(s.removedPairs ?? []), ...remove])],
    includedPairs: (s.includedPairs ?? []).filter((id) => !unInclude.has(id) && !remove.includes(id)),
    listLength: listLength(change.length),
  }));
}

/**
 * Batch edit: puts pairs back on the list. `restore` were removed by hand (the length grows to
 * make room for them again); `include` were off for another reason (past the list length, or
 * held after a restore) and are added like a pair from "Not on your list".
 */
export async function putBackOnList(change: { restore: string[]; include: string[]; length: number }): Promise<Result> {
  const restore = new Set(pairIds(change.restore));
  const include = pairIds(change.include);
  return updateSettings((s) => ({
    ...s,
    removedPairs: (s.removedPairs ?? []).filter((id) => !restore.has(id)),
    includedPairs: [...new Set([...(s.includedPairs ?? []), ...include])],
    listLength: listLength(change.length),
  }));
}

/** Batch edit "near a place": where a city, "City, ST" or ZIP code is. */
export async function findPlace(
  query: string,
): Promise<{ lat?: number; lon?: number; label?: string; error?: string }> {
  await requireCouple();
  const q = query.replace(/\s+/g, ' ').trim().slice(0, 100);
  if (!q) return { error: 'Type a city or ZIP code.' };
  const zip = /^\d{5}(-\d{4})?$/.test(q) ? q.slice(0, 5) : null;
  const m = zip ? null : /^(.+?)[,\s]+([A-Za-z]{2})$/.exec(q);
  const hit = await geocode(
    zip
      ? { street: '', city: '', state: '', zip }
      : m
        ? { street: '', city: m[1].trim(), state: m[2].toUpperCase() }
        : { street: '', city: q, state: '' },
  );
  if (!hit) return { error: `Couldn’t find “${q}”. Try “City, ST” or a 5-digit ZIP code.` };
  return { lat: hit.lat, lon: hit.lon, label: zip ? `ZIP ${zip}` : m ? `${m[1].trim()}, ${m[2].toUpperCase()}` : q };
}

/** After a restore: the pairs held off the list (programs added since that version) come in. */
export async function releaseHeldPrograms(): Promise<Result> {
  return updateSettings((s) => {
    const { heldPrograms: _h, ...rest } = s;
    return rest;
  });
}

/** Locked: the No Match rows stay at the end in their fixed order. Unlocked: they can be dragged. */
export async function setNoMatchUnlocked(unlocked: boolean): Promise<Result> {
  return updateSettings((s) => ({ ...s, noMatchUnlocked: unlocked }));
}

/**
 * Freezes the current list: computed here on the server from the couple's rows,
 * with the exact engine inputs and version so it can be reproduced later.
 */
export async function saveVersion(name: string, note: string, length?: number): Promise<Result> {
  const ctx = await requireCouple();
  const clean = name.trim().slice(0, 120) || 'Untitled';
  // Freeze exactly the length the couple is looking at (the slider may not have saved yet).
  const { snapshot } = await serverFinalList(ctx, length);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('list_versions')
    .insert({
      couple_id: ctx.couple.id,
      name: clean,
      note: note.trim() || null,
      created_by: ctx.user.id,
      engine_version: snapshot.engine_version,
      inputs_snapshot: snapshot.inputs_snapshot as never,
      pairs: snapshot.pairs as never,
    })
    .select('id, minor, list:rank_lists!list_versions_list_id_fkey(number)')
    .single();
  if (error) return { error: error.message };
  revalidatePath('/app', 'layout');
  const listNumber = (data.list as unknown as { number: number } | null)?.number;
  return { id: data.id, label: listNumber ? versionLabel(listNumber, data.minor) : undefined };
}
