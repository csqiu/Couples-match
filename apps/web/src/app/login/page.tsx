import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { safeNext } from '@/lib/safe-next';
import { Logo } from '@/components/logo';
import { BETA_FULL_MESSAGE, SIGNUP_FAILED_MESSAGE } from '@/lib/beta';
import { Card } from '@/components/ui/card';
import { getContext } from '@/lib/context';
import { createClient } from '@/lib/supabase/server';
import { DEV_LOGIN_ENABLED } from '@/lib/env';
import { LoginForm } from './login-form';

export const metadata: Metadata = { title: 'Sign in' };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; email?: string; error?: string }>;
}) {
  const { next: rawNext, email, error } = await searchParams;
  const next = safeNext(rawNext);
  if (await getContext()) redirect(next);
  const supabase = await createClient();
  const { data: full } = await supabase.rpc('beta_is_full');
  return (
    <main id="main" tabIndex={-1} className="mx-auto flex max-w-md flex-col gap-6 px-4 py-12 outline-none">
      <Logo className="self-center" />
      <Card tone="strong" className="p-6 sm:p-[30px]">
        <h1 className="font-display text-[28px] leading-tight font-semibold tracking-[-0.02em]">Sign in</h1>
        <p className="mt-1 mb-6 text-sm text-muted">
          No passwords: we email you a 6-digit code.{full ? null : ' New here? The same email creates your account.'}
        </p>
        {full ? (
          <p className="mb-4 rounded-md border border-border bg-surface-2 p-3 text-sm" role="status">
            {BETA_FULL_MESSAGE}
          </p>
        ) : null}
        {error && !(error === 'full' && full) ? (
          <p className="mb-4 text-sm text-danger" role="alert">
            {error === 'full'
              ? BETA_FULL_MESSAGE
              : error === 'signup'
                ? SIGNUP_FAILED_MESSAGE
                : 'That link has already been used or has expired. The link and the code in one email work once, together. Ask for a new code below.'}
          </p>
        ) : null}
        <LoginForm next={next} email={email} devLogin={DEV_LOGIN_ENABLED} />
        <p className="mt-5 text-xs text-muted">
          By continuing, you agree to our{' '}
          <Link href="/terms" className="underline underline-offset-2">
            Terms of Use
          </Link>{' '}
          and{' '}
          <Link href="/privacy" className="underline underline-offset-2">
            Privacy Policy
          </Link>
          .
        </p>
      </Card>
    </main>
  );
}
