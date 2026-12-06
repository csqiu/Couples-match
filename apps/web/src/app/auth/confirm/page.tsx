import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Logo } from '@/components/logo';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { parseEmailLink } from '@/lib/email-link';
import { getContext } from '@/lib/context';
import { confirmSignIn } from './actions';

export const metadata: Metadata = { title: 'Sign in', robots: { index: false, follow: false } };

/**
 * Where sign-in email links land. Opening the page doesn't sign anyone in; the button does.
 * Email scanners open links but don't press buttons, so the link still works for the
 * person (DECISIONS #143).
 */
export default async function ConfirmPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;
  const link = parseEmailLink({ get: (name) => params[name] });
  if (!link) redirect('/login?error=link');
  // Already signed in (often by typing the code from the same email, which uses up this
  // link's token): nothing to confirm, just continue (DECISIONS #152).
  if (await getContext()) redirect(link.next);

  return (
    <main id="main" tabIndex={-1} className="mx-auto flex max-w-md flex-col gap-6 px-4 py-12 outline-none">
      <Logo className="self-center" />
      <Card tone="strong" className="p-6 sm:p-[30px]">
        <h1 className="font-display text-[28px] leading-tight font-semibold tracking-[-0.02em]">Sign in</h1>
        <p className="mt-1 mb-6 text-sm text-muted">Press the button to finish signing in.</p>
        <form action={confirmSignIn}>
          <input type="hidden" name="token_hash" value={link.tokenHash} />
          <input type="hidden" name="type" value={link.type} />
          <input type="hidden" name="next" value={link.next} />
          <Button type="submit" className="w-full">
            Sign In to Pairwise
          </Button>
        </form>
      </Card>
    </main>
  );
}
