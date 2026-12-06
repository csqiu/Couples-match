'use server';
import { redirect } from 'next/navigation';
import { APP_URL, DEV_LOGIN_ENABLED } from '@/lib/env';
import { BETA_FULL_MESSAGE, SIGNUP_FAILED_MESSAGE, mightBeBetaFull, signupRefusal } from '@/lib/beta';
import { normalizeCode } from '@/lib/otp-code';
import { emailRefusedMessage } from '@/lib/sign-in-errors';
import { safeNext } from '@/lib/safe-next';
import { createClient } from '@/lib/supabase/server';

export interface LoginState {
  sent?: string;
  error?: string;
}

export async function sendMagicLink(_: LoginState, form: FormData): Promise<LoginState> {
  // "Use a different email": back to the empty form.
  const intent = form.get('intent');
  if (intent === 'change-email') return {};
  const email = String(form.get('email') ?? '')
    .trim()
    .toLowerCase();
  // "Send a new email" from the Check your email screen: on failure, stay on that screen,
  // because the code already sent still works (DECISIONS #150).
  const resend = intent === 'resend';
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: 'Enter a valid email address.' };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${APP_URL}/auth/callback?next=${encodeURIComponent(safeNext(form.get('next')))}` },
  });
  if (error) {
    if (error.status === 429)
      return { error: emailRefusedMessage(error.message, email), ...(resend ? { sent: email } : {}) };
    if (mightBeBetaFull(error.message)) {
      const { data: full } = await supabase.rpc('beta_is_full');
      return { error: signupRefusal(error.message, !!full) === 'full' ? BETA_FULL_MESSAGE : SIGNUP_FAILED_MESSAGE };
    }
    return { error: error.message };
  }
  return { sent: email };
}

export interface CodeState {
  error?: string;
  /** What was typed, so a wrong code stays in the box to fix. */
  code?: string;
}

/**
 * Signs in with the one-time code from the email. Some mail systems open the link before
 * the person does, which uses it up; a code can't be used that way (DECISIONS #145).
 */
export async function verifyCode(_: CodeState, form: FormData): Promise<CodeState> {
  const email = String(form.get('email') ?? '')
    .trim()
    .toLowerCase();
  const code = normalizeCode(form.get('code'));
  const typed = String(form.get('code') ?? '').slice(0, 20);
  if (!code) return { error: 'Enter the 6-digit code from the email.', code: typed };
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' });
  if (error) {
    if (error.status === 429) return { error: 'Too many tries. Wait a few minutes, then try again.', code: typed };
    return {
      error: 'That code didn’t work. Check it, or send a new email. Each code works once, for 60 minutes.',
      code: typed,
    };
  }
  redirect(safeNext(form.get('next')));
}

/** Password sign-in for automated tests and local development only. */
export async function devSignIn(_: LoginState, form: FormData): Promise<LoginState> {
  if (!DEV_LOGIN_ENABLED) return { error: 'Not available.' };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(form.get('email') ?? ''),
    password: String(form.get('password') ?? ''),
  });
  if (error) return { error: error.message };
  redirect(safeNext(form.get('next')));
}
