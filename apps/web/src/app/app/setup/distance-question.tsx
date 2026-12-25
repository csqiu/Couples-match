'use client';
import { useActionState, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { DISTANCE_OPTIONS, DISTANCE_QUESTION, distanceTitle, type DistanceAnswers } from '@/lib/distance-answer';
import { answerDistance, type FormState } from './actions';
import { Radio, Status } from './forms';

/**
 * The starting question on distance (DECISIONS #177), on Setup and, for anyone who hasn't
 * answered yet, in place of This or that. Nothing is preselected.
 */
export function DistanceQuestion({
  answers,
  partnerName,
}: {
  answers: DistanceAnswers;
  /** Null until a partner has joined. */
  partnerName: string | null;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(answerDistance, {});
  // Controlled, so the form keeps what was picked: React resets a form after its action runs.
  const [picked, setPicked] = useState(answers.mine === null ? '' : String(answers.mine));
  return (
    <Card data-testid="distance-question">
      <CardHeader
        title="Being together"
        description="This is only a starting point. Your This or that answers fine-tune it, and you can change it any time."
      />
      <form action={action} className="flex flex-col gap-5">
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-[13px] font-semibold">{DISTANCE_QUESTION}</legend>
          <p className="mb-1 text-xs text-muted">
            Answer for yourself. {partnerName ?? 'Your partner'} answers separately, and you’ll see each other’s answers
            once you’ve both answered.
          </p>
          {DISTANCE_OPTIONS.map((o) => (
            <Radio
              key={o.level}
              name="level"
              value={String(o.level)}
              checked={picked === String(o.level)}
              onChange={(e) => setPicked(e.target.value)}
              title={o.title}
              body={o.body}
              required
            />
          ))}
        </fieldset>
        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" disabled={pending || !picked}>
            {pending ? 'Saving…' : 'Save My Answer'}
          </Button>
          <Status state={state} />
        </div>
      </form>
      <Partner answers={answers} partnerName={partnerName} />
    </Card>
  );
}

/** Where the two of you stand. */
function Partner({ answers, partnerName }: { answers: DistanceAnswers; partnerName: string | null }) {
  const { mine, partner, partnerAnswered, farApart } = answers;
  const box = 'mt-5 rounded-2xl bg-surface-2 px-4 py-3 text-sm';
  if (mine === null) {
    return partnerAnswered ? (
      <p className={box}>{partnerName ?? 'Your partner'} has answered. You’ll see it once you do too.</p>
    ) : null;
  }
  if (partner === null) {
    return (
      <p className={box}>
        {partnerName ? `Waiting for ${partnerName} to answer.` : 'Your partner answers once they’ve joined.'} Your
        answer counts once you’ve both answered.
      </p>
    );
  }
  return (
    <div className={box} data-testid="distance-both">
      <dl className="grid gap-2 sm:grid-cols-2">
        <div>
          <dt className="text-xs text-muted">You</dt>
          <dd>{distanceTitle(mine)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">{partnerName ?? 'Your partner'}</dt>
          <dd>{distanceTitle(partner)}</dd>
        </div>
      </dl>
      <p className="mt-2 text-[13px] text-muted">
        {mine === partner
          ? 'You agree, so your list starts there.'
          : `Your list starts from the answer that gives up less to be together.${farApart ? ' This or that asks about distance first, to find what fits you both.' : ' Your This or that answers move it from there.'}`}
      </p>
    </div>
  );
}
