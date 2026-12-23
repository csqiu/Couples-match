import type { Metadata } from 'next';
import { displayName, requireCouple } from '@/lib/context';
import { loadCoupleBundle } from '@/lib/couple-data';
import { distanceAnswers } from '@/lib/distance-answer';
import { DistanceQuestion } from '../setup/distance-question';
import { CompareView } from './compare-view';

export const metadata: Metadata = { title: 'This or that' };

export default async function ComparePage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; a?: string; b?: string }>;
}) {
  const { mode, a, b } = await searchParams;
  const ctx = await requireCouple();
  const distance = distanceAnswers(ctx.couple, ctx.role);
  // Required before any question (DECISIONS #177). Only your own answer holds you up.
  if (distance.mine === null) {
    return (
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="page-title">This or that</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            One quick question first, so your list starts closer to you.
          </p>
        </div>
        <DistanceQuestion answers={distance} partnerName={ctx.partner ? displayName(ctx.partner) : null} />
      </div>
    );
  }
  const bundle = await loadCoupleBundle(ctx);
  return (
    <CompareView
      // A new ?mode, ?a or ?b starts the page afresh (links from the final list and flagged questions).
      key={`${mode ?? ''}|${a ?? ''}|${b ?? ''}`}
      data={bundle.data}
      me={bundle.me}
      names={bundle.names}
      role={ctx.role!}
      answerMode={bundle.answerMode}
      privateTiers={bundle.privateTiers}
      initialSpecific={mode === 'specific'}
      initialA={a ?? null}
      initialB={b ?? null}
    />
  );
}
