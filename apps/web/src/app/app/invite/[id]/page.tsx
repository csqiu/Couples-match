import type { Metadata } from 'next';
import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { AcceptForm } from '@/app/invite/[token]/accept-form';
import { attestationStatements } from '@/lib/attestation';
import { createClient } from '@/lib/supabase/server';
import { displayName, getContext } from '@/lib/context';
import { leavingNotice, stayWith } from '@/lib/invite-leaving';
import { DeclineForm } from '@/app/invite/[token]/decline-form';
import { acceptMyInvite, declineMyInvite } from './actions';

export const metadata: Metadata = { title: 'You’re invited' };

/**
 * An invite sent to the signed-in person's address, accepted without the emailed link:
 * signing in already proved the address (DECISIONS #146).
 */
export default async function InAppInvitePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.rpc('my_pending_invites');
  const invite = data?.find((i) => i.invite_id === id);
  const ctx = await getContext();
  const leaving = invite
    ? leavingNotice(ctx?.couple, ctx?.partner ? displayName(ctx.partner) : null, invite.match_year)
    : null;

  return (
    <Card tone="strong" className="mx-auto mt-6 max-w-md p-6 sm:p-[30px]">
      <h1 className="mb-3 font-display text-[28px] leading-tight font-semibold tracking-[-0.02em]">You’re invited</h1>
      {invite ? (
        <div className="flex flex-col gap-5">
          <p className="text-sm text-muted">
            <strong className="text-text">{invite.inviter_name}</strong> invited you to build your Couples Match list
            together for {invite.match_type === 'main' ? 'the Main Residency Match' : `the ${invite.match_name} match`},{' '}
            {invite.match_year}.
          </p>
          <AcceptForm
            action={acceptMyInvite.bind(null, id)}
            statements={attestationStatements(invite.match_type, invite.match_name, invite.match_year)}
            leaving={leaving?.text}
            {...(leaving ? { label: leaving.label } : {})}
          />
          <DeclineForm
            action={declineMyInvite.bind(null, id)}
            stayWith={stayWith(ctx?.couple, ctx?.partner ? displayName(ctx.partner) : null)}
          />
        </div>
      ) : (
        <p className="text-sm text-muted">
          This invite isn’t open anymore. It may have been accepted, cancelled or expired.{' '}
          <Link href="/app" className="underline underline-offset-2">
            Back to Pairwise
          </Link>
        </p>
      )}
    </Card>
  );
}
