'use server';
import type { EdgeReason } from '@pairwise/engine';
import { revalidatePath } from 'next/cache';
import { requireCouple } from '@/lib/context';
import { createClient } from '@/lib/supabase/server';

type Result = { error?: string };
const done = (error?: { message: string } | null): Result => {
  if (error) return { error: error.message };
  revalidatePath('/app', 'layout');
  return {};
};

/** What dropping a link changed, so Undo can put it back exactly (bug log #33). */
export interface LinkUndo {
  from: string;
  to: string;
  /** Pins that were deleted, with their original time (drags replay in that order). */
  pins: Array<{
    source: 'comparison' | 'manual_drag' | 'conflict_resolution';
    comparison_id: string | null;
    moved_pair: string | null;
    created_at: string;
  }>;
  /** Answers that were unlocked. */
  unlocked: string[];
  /** An exception was added by this drop (not one that was already there). */
  excepted: boolean;
}

/**
 * Breaks one link of a cycle. A pin is deleted (its answer stays, as a soft
 * answer); an automatic or rule link gets an exception scoped to these two pairs.
 * Returns what changed, for Undo.
 */
export async function breakLink(link: {
  from: string;
  to: string;
  reasons: EdgeReason[];
}): Promise<Result & { undo?: LinkUndo }> {
  const ctx = await requireCouple();
  const supabase = await createClient();
  const res = await dropLink(ctx, supabase, link);
  if (res.error) return res;
  done();
  return res;
}

type Ctx = Awaited<ReturnType<typeof requireCouple>>;
type Db = Awaited<ReturnType<typeof createClient>>;

async function dropLink(
  ctx: Ctx,
  supabase: Db,
  link: { from: string; to: string; reasons: EdgeReason[] },
): Promise<Result & { undo?: LinkUndo }> {
  const undo: LinkUndo = { from: link.from, to: link.to, pins: [], unlocked: [], excepted: false };
  const pins = link.reasons.filter((r): r is Extract<EdgeReason, { kind: 'pin' }> => r.kind === 'pin');
  if (pins.length) {
    const { data: gone, error } = await supabase
      .from('pins')
      .delete()
      .eq('couple_id', ctx.couple.id)
      .eq('higher_pair', link.from)
      .eq('lower_pair', link.to)
      .select('source, comparison_id, moved_pair, created_at');
    if (error) return { error: error.message };
    undo.pins = (gone ?? []) as LinkUndo['pins'];
    const comparisonIds = pins.flatMap((p) => (p.comparisonId ? [p.comparisonId] : []));
    if (comparisonIds.length) {
      const { data: unlocked, error: e2 } = await supabase
        .from('comparisons')
        .update({ locked: false })
        .in('id', comparisonIds)
        .eq('couple_id', ctx.couple.id)
        .eq('locked', true)
        .select('id');
      if (e2) return { error: e2.message };
      undo.unlocked = (unlocked ?? []).map((c) => c.id);
    }
  }
  if (link.reasons.some((r) => r.kind !== 'pin')) {
    const { error } = await supabase
      .from('rule_exceptions')
      .insert({ couple_id: ctx.couple.id, higher_pair: link.from, lower_pair: link.to, created_by: ctx.user.id });
    if (error && !error.message.includes('duplicate')) return { error: error.message };
    undo.excepted = !error;
  }
  return { undo };
}

/** What resolving a circle changed, for Undo. */
export interface CycleUndo {
  links: LinkUndo[];
  pinIds: string[];
}

/**
 * Resolves a circle by the order the couple dragged its pairs into: the links that order
 * goes against are dropped (as breakLink), and the order itself is kept as "your choice"
 * between neighbours that no remaining link already orders.
 */
export async function resolveCycle(input: {
  order: string[];
  drop: Array<{ from: string; to: string; reasons: EdgeReason[] }>;
  keep: Array<{ from: string; to: string }>;
}): Promise<Result & { undo?: CycleUndo }> {
  const ctx = await requireCouple();
  const supabase = await createClient();
  const undo: CycleUndo = { links: [], pinIds: [] };
  for (const link of input.drop) {
    const res = await dropLink(ctx, supabase, link);
    if (res.error) return { error: res.error };
    if (res.undo) undo.links.push(res.undo);
  }
  const kept = new Set(input.keep.map((k) => `${k.from}>${k.to}`));
  const pins = input.order
    .slice(1)
    .map((lower, i) => ({ higher: input.order[i], lower }))
    .filter((p) => !kept.has(`${p.higher}>${p.lower}`));
  if (pins.length) {
    const { data, error } = await supabase
      .from('pins')
      .insert(
        pins.map((p) => ({
          couple_id: ctx.couple.id,
          higher_pair: p.higher,
          lower_pair: p.lower,
          source: 'conflict_resolution' as const,
          created_by: ctx.user.id,
        })),
      )
      .select('id');
    if (error) return { error: error.message };
    undo.pinIds = (data ?? []).map((p) => p.id);
  }
  done();
  return { undo };
}

/** Undo of resolveCycle: the order's pins go, the dropped links come back. */
export async function undoCycle(undo: CycleUndo): Promise<Result> {
  const ctx = await requireCouple();
  const supabase = await createClient();
  if (undo.pinIds.length) {
    const { error } = await supabase.from('pins').delete().in('id', undo.pinIds).eq('couple_id', ctx.couple.id);
    if (error) return { error: error.message };
  }
  for (const l of undo.links) {
    const res = await restoreLink(l);
    if (res.error) return res;
  }
  return done();
}

/** Undo of breakLink: the exception goes, deleted pins come back in their old place, answers relock. */
export async function restoreLink(undo: LinkUndo): Promise<Result> {
  const ctx = await requireCouple();
  const supabase = await createClient();
  if (undo.excepted) {
    const { error } = await supabase
      .from('rule_exceptions')
      .delete()
      .eq('couple_id', ctx.couple.id)
      .eq('higher_pair', undo.from)
      .eq('lower_pair', undo.to);
    if (error) return { error: error.message };
  }
  if (undo.pins.length) {
    const { error } = await supabase.from('pins').insert(
      undo.pins.map((p) => ({
        couple_id: ctx.couple.id,
        higher_pair: undo.from,
        lower_pair: undo.to,
        source: p.source,
        comparison_id: p.comparison_id,
        moved_pair: p.moved_pair,
        created_at: p.created_at,
        created_by: ctx.user.id,
      })),
    );
    if (error) return { error: error.message };
  }
  if (undo.unlocked.length) {
    const { error } = await supabase
      .from('comparisons')
      .update({ locked: true })
      .in('id', undo.unlocked)
      .eq('couple_id', ctx.couple.id);
    if (error) return { error: error.message };
  }
  return done();
}

/** "Exceptions you've made": rules or answers overridden earlier apply again (their exceptions go). */
export async function bringBackLinks(links: Array<{ higher: string; lower: string }>): Promise<Result> {
  const ctx = await requireCouple();
  const supabase = await createClient();
  for (const l of links.slice(0, 500)) {
    const { error } = await supabase
      .from('rule_exceptions')
      .delete()
      .eq('couple_id', ctx.couple.id)
      .eq('higher_pair', l.higher)
      .eq('lower_pair', l.lower);
    if (error) return { error: error.message };
  }
  return done();
}

/** The same answer again on a second look: lock it in and make it a hard ordering. */
export async function confirmAnswer(id: string): Promise<Result> {
  const ctx = await requireCouple();
  const supabase = await createClient();
  const { data: c, error } = await supabase
    .from('comparisons')
    .update({ locked: true })
    .eq('id', id)
    .eq('couple_id', ctx.couple.id)
    .select()
    .single();
  if (error || !c) return { error: error?.message ?? 'Answer not found.' };
  if (c.winner !== 'tie') {
    const [higher, lower] = c.winner === 'left' ? [c.pair_left, c.pair_right] : [c.pair_right, c.pair_left];
    const { error: e2 } = await supabase.from('pins').insert({
      couple_id: ctx.couple.id,
      higher_pair: higher,
      lower_pair: lower,
      source: 'comparison',
      comparison_id: c.id,
      created_by: ctx.user.id,
    });
    if (e2) return { error: e2.message };
  }
  return done();
}

/** "Actually, the other one." */
export async function flipAnswer(id: string): Promise<Result> {
  const ctx = await requireCouple();
  const supabase = await createClient();
  const { data: c } = await supabase
    .from('comparisons')
    .select('winner')
    .eq('id', id)
    .eq('couple_id', ctx.couple.id)
    .single();
  if (!c) return { error: 'Answer not found.' };
  const winner = c.winner === 'left' ? 'right' : c.winner === 'right' ? 'left' : 'tie';
  // The old answer's pin goes first: if it stayed, the flipped answer would clash with it.
  const { error: pinError } = await supabase
    .from('pins')
    .delete()
    .eq('comparison_id', id)
    .eq('couple_id', ctx.couple.id);
  if (pinError) return { error: pinError.message };
  const { error } = await supabase
    .from('comparisons')
    .update({ winner, locked: false })
    .eq('id', id)
    .eq('couple_id', ctx.couple.id);
  return done(error);
}

/** What a second look changed, so Undo can put the answer back as it was. */
export interface AgainUndo {
  id: string;
  winner: 'left' | 'right' | 'tie';
  locked: boolean;
  /** Pins this second look added (the same pick again locks the answer in). */
  addedPins: string[];
  /** Pins it deleted (a different pick replaces the answer), with their original time. */
  removedPins: Array<{
    higher_pair: string;
    lower_pair: string;
    source: 'comparison' | 'manual_drag' | 'conflict_resolution';
    moved_pair: string | null;
    created_at: string;
  }>;
}

/**
 * A second look at an answer that doesn't fit the others, asked as a plain "this or that":
 * the same pick again keeps it and locks it in (so it isn't asked again); a different one
 * (or too close to call) replaces it. Returns what changed, for Undo.
 */
export async function answerAgain(
  id: string,
  winner: 'left' | 'right' | 'tie',
): Promise<Result & { undo?: AgainUndo }> {
  const ctx = await requireCouple();
  const supabase = await createClient();
  const { data: c } = await supabase
    .from('comparisons')
    .select('winner, locked, pair_left, pair_right')
    .eq('id', id)
    .eq('couple_id', ctx.couple.id)
    .single();
  if (!c) return { error: 'Answer not found.' };
  const undo: AgainUndo = { id, winner: c.winner, locked: c.locked, addedPins: [], removedPins: [] };
  if (c.winner === winner) {
    // The same answer again: lock it in and make it a hard ordering (as confirmAnswer).
    const { error } = await supabase
      .from('comparisons')
      .update({ locked: true })
      .eq('id', id)
      .eq('couple_id', ctx.couple.id);
    if (error) return { error: error.message };
    if (winner !== 'tie') {
      const [higher, lower] = winner === 'left' ? [c.pair_left, c.pair_right] : [c.pair_right, c.pair_left];
      const { data: pin, error: e2 } = await supabase
        .from('pins')
        .insert({
          couple_id: ctx.couple.id,
          higher_pair: higher,
          lower_pair: lower,
          source: 'comparison',
          comparison_id: id,
          created_by: ctx.user.id,
        })
        .select('id')
        .single();
      if (e2) return { error: e2.message };
      if (pin) undo.addedPins.push(pin.id);
    }
    done();
    return { undo };
  }
  // The old answer's pin goes first: if it stayed, the new answer would clash with it.
  const { data: gone, error: pinError } = await supabase
    .from('pins')
    .delete()
    .eq('comparison_id', id)
    .eq('couple_id', ctx.couple.id)
    .select('higher_pair, lower_pair, source, moved_pair, created_at');
  if (pinError) return { error: pinError.message };
  undo.removedPins = (gone ?? []) as AgainUndo['removedPins'];
  const { error } = await supabase
    .from('comparisons')
    .update({ winner, locked: false })
    .eq('id', id)
    .eq('couple_id', ctx.couple.id);
  if (error) return { error: error.message };
  done();
  return { undo };
}

/** Undo of answerAgain: the answer, its lock and its pins go back to what they were. */
export async function undoAnswerAgain(undo: AgainUndo): Promise<Result> {
  const ctx = await requireCouple();
  const supabase = await createClient();
  if (undo.addedPins.length) {
    const { error } = await supabase.from('pins').delete().in('id', undo.addedPins).eq('couple_id', ctx.couple.id);
    if (error) return { error: error.message };
  }
  const { error } = await supabase
    .from('comparisons')
    .update({ winner: undo.winner, locked: undo.locked })
    .eq('id', undo.id)
    .eq('couple_id', ctx.couple.id);
  if (error) return { error: error.message };
  if (undo.removedPins.length) {
    const { error: e2 } = await supabase.from('pins').insert(
      undo.removedPins.map((p) => ({
        couple_id: ctx.couple.id,
        higher_pair: p.higher_pair,
        lower_pair: p.lower_pair,
        source: p.source,
        comparison_id: undo.id,
        moved_pair: p.moved_pair,
        created_at: p.created_at,
        created_by: ctx.user.id,
      })),
    );
    if (e2) return { error: e2.message };
  }
  return done();
}

export async function removeAnswer(id: string): Promise<Result> {
  const ctx = await requireCouple();
  const supabase = await createClient();
  const { error } = await supabase.from('comparisons').delete().eq('id', id).eq('couple_id', ctx.couple.id);
  return done(error);
}

/** Settles a disagreement from separate answering with one answer you both agree on. */
export async function resolveDisagreement(
  left: string,
  right: string,
  winner: 'left' | 'right' | 'tie',
): Promise<Result & { id?: string }> {
  const ctx = await requireCouple();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('comparisons')
    .insert({
      couple_id: ctx.couple.id,
      pair_left: left,
      pair_right: right,
      winner,
      answered_by: ctx.user.id,
      both_agreed: true,
    })
    .select('id')
    .single();
  if (error || !data) return { error: error?.message ?? 'Could not save your answer.' };
  done();
  // The id is for Undo: taking the shared answer back (removeAnswer) reopens the disagreement.
  return { id: data.id };
}
