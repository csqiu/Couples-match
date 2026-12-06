'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { ATTESTATION_MISSING, attestationFromForm, attestationStatements } from '@/lib/attestation';
import { INVITE_MESSAGES as MESSAGES, inviteErrorMessage as messageFor } from '@/lib/invite-messages';
import type { EmailOtpType } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';

export async function acceptInvite(token: string, _: { error?: string }, form: FormData): Promise<{ error?: string }> {
  const supabase = await createClient();
  // The statement names the couple's match and year, read from the invite (not the form).
  const { data } = await supabase.rpc('invite_preview', { p_token: token });
  const invite = data?.[0];
  if (!invite || invite.status !== 'valid') return { error: MESSAGES.invite_invalid };
  const statement = attestationFromForm(
    form,
    attestationStatements(invite.match_type, invite.match_name, invite.match_year),
  );
  if (!statement) return { error: ATTESTATION_MISSING };
  const { error: attestError } = await supabase.rpc('record_attestation', {
    p_match_year: invite.match_year,
    p_statement: statement,
  });
  if (attestError) return { error: attestError.message };
  const { error } = await supabase.rpc('accept_invite', { p_token: token, p_leave_current: form.get('leave') === '1' });
  if (error) return { error: messageFor(error.message) };
  // The app layout holds the invite banner; without this it stays after joining.
  revalidatePath('/app', 'layout');
  redirect('/app/setup?joined=1');
}

/**
 * One press for an invited partner with no account: create it, sign in, record the
 * statement, accept (DECISIONS #146). The join-invite edge function checks the invite and
 * creates the account; it refuses existing accounts, who sign in instead.
 */
export async function joinInvite(token: string, _: { error?: string }, form: FormData): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { data } = await supabase.rpc('invite_preview', { p_token: token });
  const invite = data?.[0];
  if (!invite || invite.status !== 'valid') return { error: MESSAGES.invite_invalid };
  if (invite.has_account) return { error: MESSAGES.has_account };
  const statement = attestationFromForm(
    form,
    attestationStatements(invite.match_type, invite.match_name, invite.match_year),
  );
  if (!statement) return { error: ATTESTATION_MISSING };

  const { data: joined, error: joinError } = await supabase.functions.invoke<{ tokenHash: string; type: EmailOtpType }>(
    'join-invite',
    {
      body: { token },
    },
  );
  if (joinError || !joined?.tokenHash) {
    const body = await (joinError as { context?: Response } | null)?.context?.json?.().catch(() => null);
    const code = typeof body?.error === 'string' ? body.error : 'join_failed';
    return { error: MESSAGES[code] ?? 'We couldn’t create your account. Try again in a minute.' };
  }
  const { error: signInError } = await supabase.auth.verifyOtp({ token_hash: joined.tokenHash, type: joined.type });
  if (signInError) return { error: 'We couldn’t sign you in. Try again in a minute.' };

  const { error: attestError } = await supabase.rpc('record_attestation', {
    p_match_year: invite.match_year,
    p_statement: statement,
  });
  if (attestError) return { error: attestError.message };
  const { error } = await supabase.rpc('accept_invite', { p_token: token });
  if (error) return { error: messageFor(error.message) };
  // The app layout holds the invite banner; without this it stays after joining.
  revalidatePath('/app', 'layout');
  redirect('/app/setup?joined=1');
}

/** Declining from the emailed link (DECISIONS #154): signed in as the invited address. */
export async function declineInvite(token: string): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc('decline_invite', { p_token: token });
  if (error) return { error: messageFor(error.message) };
  revalidatePath('/app', 'layout');
  redirect('/app/setup?declined=1');
}
