import { DEFAULT_DISTANCE_BANDS } from '@pairwise/engine';
import type { StoredSettings } from '@pairwise/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { AvatarPair } from '@/components/avatar';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { displayName, requireContext } from '@/lib/context';
import { distanceAnswers } from '@/lib/distance-answer';
import { matchYearOptions } from '@/lib/match-year';
import { createClient } from '@/lib/supabase/server';
import { LeaveCouple } from '../account/account-forms';
import { DistanceQuestion } from './distance-question';
import { InviteForm, ProfileForm, SettingsForm, StartCoupleForm, type SpecialtyOption } from './forms';

export const metadata: Metadata = { title: 'Setup' };

/**
 * The time `days` ago. A server component renders once per request, so reading the clock is
 * fine here; React's purity rule is for components that re-render in the browser.
 */
function daysAgo(days: number) {
  return new Date(Date.now() - days * 86400_000).toISOString();
}

export default async function SetupPage({
  searchParams,
}: {
  searchParams: Promise<{ joined?: string; declined?: string }>;
}) {
  const { joined, declined } = await searchParams;
  const ctx = await requireContext();
  const supabase = await createClient();
  const { data: specialtyRows } = await supabase
    .from('specialties')
    .select('*')
    .neq('match_type', 'other')
    .neq('code', 'no-match')
    .order('name');
  const specialties: SpecialtyOption[] = (specialtyRows ?? []).map((s) => ({
    code: s.code,
    name: s.name,
    group: s.match_type === 'main' ? 'Residency (Main Residency Match)' : `Fellowship (${s.match_name})`,
  }));
  const settings = (ctx.couple?.settings ?? {}) as StoredSettings;
  // If a couple ended recently, say so: otherwise the partner who stayed just finds themselves back at setup.
  const { data: ended } = ctx.couple
    ? { data: null }
    : await supabase
        .from('couples')
        .select('dissolved_at')
        .eq('status', 'dissolved')
        .gt('dissolved_at', daysAgo(30))
        .order('dissolved_at', { ascending: false })
        .limit(1)
        .maybeSingle();
  const distance = ctx.couple ? distanceAnswers(ctx.couple, ctx.role) : null;
  const matchLabel = ctx.specialty
    ? ctx.specialty.match_type === 'main'
      ? 'the Main Residency Match'
      : `the ${ctx.specialty.match_name} fellowship match`
    : '';

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="page-title">Welcome{ctx.profile.display_name ? `, ${ctx.profile.display_name}` : ''}</h1>
        <p className="mt-1 text-sm text-muted">A few details, then you’ll pick and rank your programs.</p>
      </div>
      {ended?.dissolved_at ? (
        <p className="rounded-2xl border border-glass-border bg-warn-soft/85 px-4 py-3 text-sm text-warn" role="status">
          Your couple ended on{' '}
          {new Date(ended.dissolved_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}. Your own
          program list is saved with you and comes along when you start or join your next couple. The couple’s shared
          answers and versions are deleted after 30 days.
        </p>
      ) : null}
      {joined ? (
        <p
          className="rounded-2xl border border-glass-border bg-accent-soft/80 px-4 py-3 text-sm text-accent"
          role="status"
        >
          You’ve joined {displayName(ctx.partner)}. You can each build your own list now.
        </p>
      ) : null}
      {declined ? (
        <p className="rounded-2xl border border-glass-border bg-surface-2 px-4 py-3 text-sm" role="status">
          You declined the invite. Nothing else changed.
        </p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <Card>
          <CardHeader title="About you" />
          <ProfileForm
            displayName={ctx.profile.display_name ?? ''}
            specialty={ctx.profile.specialty}
            specialties={specialties}
          />
        </Card>

        {/* Always shown: a partner who joined by invite may never have picked a specialty, and
          after their couple ends they need this card to start one or wait for an invite. */}
        {
          <Card>
            <CardHeader
              title="Your couple"
              action={
                ctx.couple ? (
                  <Badge tone={ctx.couple.status === 'active' ? 'accent' : 'warn'}>
                    {ctx.couple.status === 'active' ? 'Linked' : 'Waiting for partner'}
                  </Badge>
                ) : null
              }
            />
            {!ctx.couple && !ctx.profile.specialty ? (
              <p className="text-sm text-muted">
                Choose your specialty first, then start a couple and invite your partner. If your partner invites you
                instead, their invite shows at the top of the page.
              </p>
            ) : !ctx.couple ? (
              <StartCoupleForm
                years={matchYearOptions()}
                matchLabel={matchLabel}
                match={ctx.specialty ? { type: ctx.specialty.match_type, name: ctx.specialty.match_name } : null}
              />
            ) : (
              <div className="flex flex-col gap-5">
                <div className="flex items-center gap-3">
                  <AvatarPair
                    size="lg"
                    names={
                      ctx.role === 'b'
                        ? [displayName(ctx.partner, 'Partner'), displayName(ctx.profile, 'You')]
                        : [displayName(ctx.profile, 'You'), displayName(ctx.partner, 'Partner')]
                    }
                  />
                  <p className="font-display text-[15.5px] font-semibold">
                    {displayName(ctx.profile, 'You')}
                    {ctx.partner ? <> &amp; {displayName(ctx.partner)}</> : null}
                  </p>
                </div>
                <p className="text-sm text-muted">
                  {ctx.couple.match_type === 'main' ? 'Main Residency Match' : ctx.couple.match_name} ·{' '}
                  {ctx.couple.match_year}
                  {ctx.partner ? (
                    <>
                      {' '}
                      · with <strong className="text-text">{displayName(ctx.partner)}</strong>
                    </>
                  ) : null}
                </p>
                {ctx.couple.status === 'pending' && ctx.role === 'a' ? (
                  <InviteForm openInvite={ctx.openInvite} declined={ctx.declinedInvite} />
                ) : null}
                {ctx.couple.status === 'pending' ? (
                  <p className="text-xs text-muted">You can start choosing programs while you wait.</p>
                ) : null}
                <LeaveCouple partnerName={ctx.partner ? displayName(ctx.partner) : null} purgeDays={30} />
              </div>
            )}
          </Card>
        }
      </div>

      {distance ? (
        <DistanceQuestion answers={distance} partnerName={ctx.partner ? displayName(ctx.partner) : null} />
      ) : null}

      {ctx.couple ? (
        <Card>
          <CardHeader title="Couple settings" description="Shared by both of you. You can change these any time." />
          <SettingsForm
            privacy={settings.privacy ?? 'shared'}
            answerMode={settings.answerMode ?? 'together'}
            bands={{ ...DEFAULT_DISTANCE_BANDS, ...(settings.distanceBands ?? {}) }}
          />
        </Card>
      ) : null}

      {distance ? (
        <div className="flex flex-wrap items-center justify-end gap-3">
          {distance.mine === null ? (
            <>
              <p id="next-hint" className="text-sm text-muted">
                Answer “Being together” first.
              </p>
              <Button disabled aria-describedby="next-hint">
                Next: Choose Programs
              </Button>
            </>
          ) : (
            <Link href="/app/programs" className={buttonVariants()}>
              Next: Choose Programs
            </Link>
          )}
        </div>
      ) : null}
    </div>
  );
}
