import { MailOpen } from 'lucide-react';
import Link from 'next/link';

/**
 * Shown on every app page while an invite sent to my address is open, so someone who
 * already has an account can accept without the email (DECISIONS #146).
 */
export function InviteBanner({
  invites,
}: {
  invites: { invite_id: string; inviter_name: string; match_year: number }[];
}) {
  if (invites.length === 0) return null;
  const [first] = invites;
  return (
    <div
      role="status"
      className="glass-strong flex flex-wrap items-center gap-3 rounded-2xl border border-glass-border px-4 py-3 text-sm shadow-soft"
    >
      <MailOpen className="h-5 w-5 shrink-0 text-partner-2" aria-hidden />
      <p className="min-w-0 flex-1">
        <strong>{first.inviter_name}</strong> invited you to plan your {first.match_year} Couples Match list together.
        {invites.length > 1 ? ` (${invites.length} invites)` : null}
      </p>
      <Link href={`/app/invite/${first.invite_id}`} className="font-semibold underline underline-offset-2">
        View Invite
      </Link>
    </div>
  );
}
