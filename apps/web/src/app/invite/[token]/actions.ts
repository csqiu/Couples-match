'use server';
import { redirect } from 'next/navigation';
import { ATTESTATION_MISSING, attestationFromForm, attestationStatements } from '@/lib/attestation';
import { createClient } from '@/lib/supabase/server';

const MESSAGES: Record<string, string> = {
  invite_invalid: 'This invite link has already been used or was cancelled. Ask your partner to send a new one.',
  invite_expired: 'This invite has expired. Ask your partner to send a new one.',
  invite_email_mismatch: 'You’re signed in with a different email than the one invited.',
  already_in_couple: 'You’re already in a couple for this match year.',
  different_match: 'You and your partner need to be in the same NRMP match.',
  attestation_required: ATTESTATION_MISSING,
};

export async function acceptInvite(token: string, _: { error?: string }, form: FormData): Promise<{ error?: string }> {
  const supabase = await createClient();
  // The statement names the couple's match and year, read from the invite (not the form).
  const { data } = await supabase.rpc('invite_preview', { p_token: token });
  const invite = data?.[0];
  if (!invite || invite.status !== 'valid') return { error: MESSAGES.invite_invalid };
  const statement = attestationFromForm(form, attestationStatements(invite.match_type, invite.match_name, invite.match_year));
  if (!statement) return { error: ATTESTATION_MISSING };
  const { error: attestError } = await supabase.rpc('record_attestation', { p_match_year: invite.match_year, p_statement: statement });
  if (attestError) return { error: attestError.message };
  const { error } = await supabase.rpc('accept_invite', { p_token: token });
  if (error) {
    const key = Object.keys(MESSAGES).find((k) => error.message.includes(k));
    return { error: key ? MESSAGES[key] : error.message };
  }
  redirect('/app/setup?joined=1');
}
