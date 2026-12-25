import type { Metadata } from 'next';
import { Logo } from '@/components/logo';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { attestationStatements } from '@/lib/attestation';
import { displayName, getContext } from '@/lib/context';
import { leavingNotice, stayWith } from '@/lib/invite-leaving';
import { createClient } from '@/lib/supabase/server';
import { DEV_LOGIN_ENABLED } from '@/lib/env';
import { LoginForm } from '@/app/login/login-form';
import { AcceptForm } from './accept-form';
import { acceptInvite, declineInvite, joinInvite } from './actions';
import { DeclineForm } from './decline-form';

export const metadata: Metadata = { title: 'You’re invited' };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = await createClient();
  const [{ data }, ctx] = await Promise.all([supabase.rpc('invite_preview', { p_token: token }), getContext()]);
  const invite = data?.[0];

  let body;
  if (!invite || invite.status !== 'valid') {
    const why =
      invite?.status === 'expired'
        ? 'has expired'
        : invite?.status === 'accepted'
          ? 'has already been used'
          : 'isn’t valid anymore';
    body =
      invite?.status === 'declined' ? (
        <p className="text-sm text-muted">
          This invite was declined. If you change your mind, ask {invite.inviter_name} to send a new one.
        </p>
      ) : (
        <p className="text-sm text-muted">
          This invite link {why}. Ask your partner to send a new one from their setup page.
        </p>
      );
  } else {
    const match = invite.match_type === 'main' ? 'the Main Residency Match' : `the ${invite.match_name} match`;
    const signedInAs = ctx?.user.email.toLowerCase();
    const statements = attestationStatements(invite.match_type, invite.match_name, invite.match_year);
    body = (
      <div className="flex flex-col gap-5">
        <p className="text-sm text-muted">
          <strong className="text-text">{invite.inviter_name}</strong> invited you to build your Couples Match list
          together for {match}, {invite.match_year}.
        </p>
        {!ctx && !invite.has_account ? (
          // New to Pairwise: one press creates the account and joins (DECISIONS #146).
          <AcceptForm
            action={joinInvite.bind(null, token)}
            statements={statements}
            label="Create Account and Join"
            pendingLabel="Joining…"
            note={`This creates your Pairwise account for ${invite.invited_email}. Next time, sign in with that address.`}
          />
        ) : !ctx ? (
          // Has an account, or a link we didn't email (DECISIONS #178): sign in right here, then
          // come back to accept. Signing in makes the account if there isn't one.
          <div className="flex flex-col gap-3">
            <p className="text-sm text-muted">
              Sign in to accept. We’ll email a code to the address this invite was sent to.
            </p>
            <LoginForm next={`/invite/${token}`} email={invite.invited_email} devLogin={DEV_LOGIN_ENABLED} />
          </div>
        ) : signedInAs !== invite.invited_email.toLowerCase() ? (
          <div className="flex flex-col gap-3 text-sm">
            <p className="text-danger">
              You’re signed in as {ctx.user.email}, but this invite is for {invite.invited_email}.
            </p>
            <form action="/auth/signout" method="post">
              {/* Back to this invite after signing in with the invited email (bug log #41). */}
              <input type="hidden" name="next" value={`/invite/${token}`} />
              <input type="hidden" name="email" value={invite.invited_email} />
              <button className={buttonVariants({ variant: 'secondary' })}>Sign Out and Switch Account</button>
            </form>
          </div>
        ) : (
          (() => {
            const leaving = leavingNotice(ctx.couple, ctx.partner ? displayName(ctx.partner) : null, invite.match_year);
            return (
              <>
                <AcceptForm
                  action={acceptInvite.bind(null, token)}
                  statements={statements}
                  leaving={leaving?.text}
                  {...(leaving ? { label: leaving.label } : {})}
                />
                <DeclineForm
                  action={declineInvite.bind(null, token)}
                  stayWith={stayWith(ctx.couple, ctx.partner ? displayName(ctx.partner) : null)}
                />
              </>
            );
          })()
        )}
      </div>
    );
  }

  return (
    <main id="main" tabIndex={-1} className="outline-none mx-auto flex max-w-md flex-col gap-6 px-4 py-12">
      <Logo className="self-center" />
      <Card tone="strong" className="p-6 sm:p-[30px]">
        <h1 className="mb-3 font-display text-[28px] leading-tight font-semibold tracking-[-0.02em]">You’re invited</h1>
        {body}
      </Card>
    </main>
  );
}
