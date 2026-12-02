'use server';
import { redirect } from 'next/navigation';
import { isBetaFull } from '@/lib/beta';
import { parseEmailLink } from '@/lib/email-link';
import { createClient } from '@/lib/supabase/server';

/** Uses the sign-in link's one-time token. Only runs when the person presses the button. */
export async function confirmSignIn(form: FormData): Promise<void> {
  const link = parseEmailLink({ get: (name) => {
    const value = form.get(name);
    return typeof value === 'string' ? value : null;
  } });
  if (!link) redirect('/login?error=link');
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ token_hash: link.tokenHash, type: link.type });
  if (error) redirect(isBetaFull(error.message) ? '/login?error=full' : '/login?error=link');
  redirect(link.next);
}
