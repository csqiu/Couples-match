'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { ATTESTATION_MISSING, attestationFromForm, attestationStatements } from '@/lib/attestation';
import { INVITE_MESSAGES, inviteErrorMessage } from '@/lib/invite-messages';
import { createClient } from '@/lib/supabase/server';

/** Accepting from inside the app (the invite banner): the address is proven by being signed in. */
export async function acceptMyInvite(
  inviteId: string,
  _: { error?: string },
  form: FormData,
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { data } = await supabase.rpc('my_pending_invites');
  const invite = data?.find((i) => i.invite_id === inviteId);
  if (!invite) return { error: INVITE_MESSAGES.invite_invalid };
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
  const { error } = await supabase.rpc('accept_my_invite', {
    p_invite: inviteId,
    p_leave_current: form.get('leave') === '1',
  });
  if (error) return { error: inviteErrorMessage(error.message) };
  // The app layout holds the invite banner; without this it stays after joining.
  revalidatePath('/app', 'layout');
  redirect('/app/setup?joined=1');
}

/** Declining from the banner (DECISIONS #154). */
export async function declineMyInvite(inviteId: string): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc('decline_my_invite', { p_invite: inviteId });
  if (error) return { error: inviteErrorMessage(error.message) };
  revalidatePath('/app', 'layout');
  redirect('/app/setup?declined=1');
}
