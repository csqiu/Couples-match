'use server';
import { DEFAULT_DISTANCE_BANDS } from '@pairwise/engine';
import type { StoredSettings } from '@pairwise/db';
import { revalidatePath } from 'next/cache';
import { APP_URL, DEV_LOGIN_ENABLED, SUPABASE_URL } from '@/lib/env';
import { requireContext } from '@/lib/context';
import { ATTESTATION_MISSING, attestationFromForm, attestationStatements } from '@/lib/attestation';
import { matchYearOptions } from '@/lib/match-year';
import { distanceAnswers } from '@/lib/distance-answer';
import { updateCoupleSettings } from '@/lib/couple-settings';
import { createClient } from '@/lib/supabase/server';

export interface FormState {
  ok?: string;
  error?: string;
  inviteLink?: string;
}

const ERRORS: Record<string, string> = {
  already_in_couple: 'You’re already in a couple for that match year.',
  cannot_invite_self: 'Invite your partner’s email, not your own.',
  invalid_email: 'Enter a valid email address.',
  couple_not_pending: 'Your partner has already joined.',
  not_allowed: 'Only the partner who started the couple can do that.',
  resend_too_soon: 'You just sent one. You can send another 2 minutes after the last.',
  email_failed: 'We couldn’t send the email. Check the address and try again.',
  attestation_required: ATTESTATION_MISSING,
  invalid_level: 'Pick the answer that fits you best.',
};
const friendly = (msg: string) => ERRORS[Object.keys(ERRORS).find((k) => msg.includes(k)) ?? ''] ?? msg;

export async function saveProfile(_: FormState, form: FormData): Promise<FormState> {
  const ctx = await requireContext();
  const supabase = await createClient();
  const display_name =
    String(form.get('display_name') ?? '')
      .trim()
      .slice(0, 60) || null;
  const specialty = String(form.get('specialty') ?? '') || null;
  // Checked even when no specialty was set yet: a partner who joined by invite picks one
  // later, and it must be in the couple's match (DECISIONS #155).
  if (ctx.couple && specialty && specialty !== ctx.profile.specialty) {
    const { data: s } = await supabase
      .from('specialties')
      .select('match_type, match_name')
      .eq('code', specialty!)
      .single();
    if (s && (s.match_type !== ctx.couple.match_type || s.match_name !== ctx.couple.match_name)) {
      return { error: 'That specialty is in a different match than your couple.' };
    }
  }
  const { error } = await supabase.from('profiles').update({ display_name, specialty }).eq('user_id', ctx.user.id);
  if (error) return { error: error.message };
  revalidatePath('/app', 'layout');
  return { ok: 'Saved.' };
}

export async function startCouple(_: FormState, form: FormData): Promise<FormState> {
  const ctx = await requireContext();
  if (ctx.couple) return { error: 'You already have a couple.' };
  const supabase = await createClient();
  const year = Number(form.get('match_year'));
  if (!matchYearOptions().includes(year)) return { error: 'Pick a match year.' };
  const { data: s } = await supabase
    .from('specialties')
    .select('match_type, match_name')
    .eq('code', ctx.profile.specialty ?? '')
    .single();
  if (!s || s.match_type === 'other') return { error: 'Choose a specialty that is in the NRMP first.' };
  const statement = attestationFromForm(form, attestationStatements(s.match_type, s.match_name, year));
  if (!statement) return { error: ATTESTATION_MISSING };
  const { error: attestError } = await supabase.rpc('record_attestation', {
    p_match_year: year,
    p_statement: statement,
  });
  if (attestError) return { error: friendly(attestError.message) };
  const { error } = await supabase.from('couples').insert({
    partner_a: ctx.user.id,
    match_type: s.match_type as 'main' | 'sms_fellowship',
    match_name: s.match_name,
    match_year: year,
  });
  if (error) return { error: friendly(error.message) };
  revalidatePath('/app', 'layout');
  return { ok: 'Couple started. Now invite your partner.' };
}

/**
 * Sends the invite by email. The link only ever travels in the email: partners join through
 * it, never through a copied link (DECISIONS #152). Resending to the same address keeps the
 * earlier emails working; the database allows one email per 2 minutes.
 */
export async function invitePartner(_: FormState, form: FormData): Promise<FormState> {
  const ctx = await requireContext();
  if (!ctx.couple) return { error: 'Start your couple first.' };
  const email = String(form.get('email') ?? '')
    .trim()
    .toLowerCase();
  const supabase = await createClient();

  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) return { error: 'Sign in again, then send the invite.' };
  const res = await fetch(`${SUPABASE_URL}/functions/v1/send-invite`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ coupleId: ctx.couple.id, email }),
  }).catch(() => null);
  if (res?.ok) {
    revalidatePath('/app', 'layout');
    return { ok: `Invite emailed to ${email}.` };
  }
  const body = res ? await res.json().catch(() => ({})) : {};
  const notConfigured =
    !res ||
    res.status === 404 ||
    body.error === 'email_not_configured' ||
    (res.status >= 500 && typeof body.error !== 'string');
  if (!notConfigured) return { error: friendly(String(body.error ?? 'Could not send the invite.')) };

  // Local development only (no email set up): show the link so the flow can be tested.
  if (!DEV_LOGIN_ENABLED) return { error: 'Invites can’t be emailed right now. Try again in a few minutes.' };
  const { data, error } = await supabase.rpc('create_invite', { p_couple: ctx.couple.id, p_email: email });
  if (error || !data?.[0]) return { error: friendly(error?.message ?? 'Could not create the invite.') };
  revalidatePath('/app', 'layout');
  return {
    ok: `Development: email isn’t set up, so here is the link for ${email}.`,
    inviteLink: `${APP_URL}/invite/${data[0].token}`,
  };
}

export async function revokeInvite(inviteId: string) {
  const supabase = await createClient();
  await supabase.rpc('revoke_invite', { p_invite: inviteId });
  revalidatePath('/app', 'layout');
}

/** My own answer to "How much does being together matter to you?" (DECISIONS #177). */
export async function answerDistance(_: FormState, form: FormData): Promise<FormState> {
  const ctx = await requireContext();
  if (!ctx.couple) return { error: 'No couple yet.' };
  const mine = distanceAnswers(ctx.couple, ctx.role).mine;
  const supabase = await createClient();
  const { error } = await supabase.rpc('answer_distance', {
    p_couple: ctx.couple.id,
    p_level: Number(form.get('level')),
  });
  if (error) return { error: friendly(error.message) };
  revalidatePath('/app', 'layout');
  return {
    ok: mine === null ? 'Saved.' : 'Saved. Your list may reorder. Your This or that answers are kept.',
  };
}

export async function saveSettings(_: FormState, form: FormData): Promise<FormState> {
  const ctx = await requireContext();
  if (!ctx.couple) return { error: 'No couple yet.' };
  const num = (k: string, d: number) => {
    const v = Number(form.get(k));
    return Number.isFinite(v) && v > 0 ? Math.round(v) : d;
  };
  const togetherMi = num('togetherMi', DEFAULT_DISTANCE_BANDS.togetherMi);
  const commutableMi = num('commutableMi', DEFAULT_DISTANCE_BANDS.commutableMi);
  const drivableMi = num('drivableMi', DEFAULT_DISTANCE_BANDS.drivableMi);
  if (!(togetherMi < commutableMi && commutableMi < drivableMi)) {
    return { error: 'Distances must increase: Together < Commutable < Drivable.' };
  }
  // Only these three change; everything else is read fresh, so a partner's changes since the
  // page loaded (added pairs, flagged questions, list length…) aren't undone (bug log #38).
  const { error } = await updateCoupleSettings((s: StoredSettings) => ({
    ...s,
    privacy: form.get('privacy') === 'private_tiers' ? 'private_tiers' : 'shared',
    answerMode: form.get('answerMode') === 'separately' ? 'separately' : 'together',
    distanceBands: { togetherMi, commutableMi, drivableMi },
  }));
  if (error) return { error };
  return { ok: 'Settings saved.' };
}
