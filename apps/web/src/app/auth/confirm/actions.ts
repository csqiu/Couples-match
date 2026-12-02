'use server';
import { redirect } from 'next/navigation';
import { parseEmailLink } from '@/lib/email-link';
import { createClient } from '@/lib/supabase/server';

/**
 * Uses the sign-in link's one-time token. Only runs when the person presses the button.
 * The account already exists by now (it's created when the email is sent), so a failure
 * here is always a used or expired link, never the beta cap.
 */
export async function confirmSignIn(form: FormData): Promise<void> {
  const link = parseEmailLink({ get: (name) => {
    const value = form.get(name);
    return typeof value === 'string' ? value : null;
  } });
  if (!link) redirect('/login?error=link');
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ token_hash: link.tokenHash, type: link.type });
  redirect(error ? '/login?error=link' : link.next);
}
