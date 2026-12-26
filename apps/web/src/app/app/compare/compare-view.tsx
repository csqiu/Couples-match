'use client';
import type { ComparisonRow, CoupleData, StoredSettings } from '@pairwise/db';
import { questionKey } from '@pairwise/engine';
import { ArrowLeft, Crosshair, Flag, Undo2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState, useTransition } from 'react';
import { EngineError } from '@/components/engine-error';
import { PairChip } from '@/components/pair';
import { PairDetailsToggle } from '@/components/pair-compact';
import { Button, buttonVariants } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { hiddenTierSlot } from '@/lib/private-tiers';
import type { FlaggedView, QuestionView } from '@/lib/analysis';
import { useAnalysis } from '@/lib/use-analysis';
import { useIsPhone } from '@/lib/use-is-phone';
import { usePairDetails } from '@/lib/use-pair-details';
import { answer, deferQuestion, setQuestionFlag, undeferQuestion, undoAnswer } from './actions';
import { HowToAnswer } from './how-to-answer';
import { PhoneCompareHeader, PhoneQuestion } from './phone-compare';
import { QuestionBlock } from './question-block';
import { SpecificComparison } from './specific';

type LocalAnswer = {
  tempId: string;
  realId?: string;
  row: Pick<
    ComparisonRow,
    'id' | 'pair_left' | 'pair_right' | 'winner' | 'answered_by' | 'both_agreed' | 'locked' | 'seq'
  >;
};

export function CompareView({
  data,
  me,
  names,
  role,
  answerMode,
  privateTiers,
  initialSpecific = false,
  initialA = null,
  initialB = null,
}: {
  data: CoupleData;
  me: string;
  names: [string, string];
  role: 'a' | 'b';
  answerMode: 'together' | 'separately';
  privateTiers: boolean;
  /** Open in "Make a specific comparison" mode (?mode=specific). */
  initialSpecific?: boolean;
  /** A pair to start that mode's "This" with (?a=). */
  initialA?: string | null;
  /** And "That" (?b=). */
  initialB?: string | null;
}) {
  const router = useRouter();
  const [specific, setSpecific] = useState(initialSpecific);
  function toggleSpecific() {
    const next = !specific;
    setSpecific(next);
    router.replace(next ? '/app/compare?mode=specific' : '/app/compare', { scroll: false });
    // Answers saved in specific mode come back with the server's copy.
    if (!next) router.refresh();
  }
  const [local, setLocal] = useState<LocalAnswer[]>([]);
  // Saved-for-later and flag changes, shown at once (the server copy catches up on revalidate).
  const [localDeferred, setLocalDeferred] = useState<string[]>([]);
  const [localFlags, setLocalFlags] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(0);
  const [, startSave] = useTransition();
  const toast = useToast();
  // Phones get their own layout: tap a pair to answer, and every answer can be undone (DECISIONS #181).
  const phone = useIsPhone();
  const [details, setDetails] = usePairDetails();

  // Server rows plus my answers that haven't come back from the server yet.
  const merged = useMemo<CoupleData>(() => {
    const serverIds = new Set(data.comparisons.map((c) => c.id));
    const extra = local.filter((l) => !(l.realId && serverIds.has(l.realId))).map((l) => l.row);
    const stored = (data.couple.settings ?? {}) as StoredSettings;
    const flagged = new Set(stored.flaggedQuestions ?? []);
    for (const [k, on] of Object.entries(localFlags)) {
      if (on) flagged.add(k);
      else flagged.delete(k);
    }
    const settings: StoredSettings = {
      ...stored,
      deferredQuestions: [...new Set([...(stored.deferredQuestions ?? []), ...localDeferred])],
      flaggedQuestions: [...flagged],
    };
    return {
      ...data,
      couple: { ...data.couple, settings: settings as never },
      comparisons: [...data.comparisons, ...extra],
    };
  }, [data, local, localDeferred, localFlags]);

  function flagLocally(left: string, right: string, on: boolean) {
    setLocalFlags((f) => ({ ...f, [questionKey(left, right)]: on }));
  }

  /** "Come back to this later": skip it now; it returns once the other questions run out. */
  function later(q: QuestionView, flag: boolean) {
    const key = questionKey(q.left.id, q.right.id);
    setLocalDeferred((xs) => [...xs, key]);
    flagLocally(q.left.id, q.right.id, flag);
    startSave(async () => {
      const res = await deferQuestion(q.left.id, q.right.id, flag);
      if (res.error) {
        setLocalDeferred((xs) => xs.filter((x) => x !== key));
        toast({ message: `Couldn’t save that: ${res.error}` });
      } else
        toast({
          group: 'answer',
          message: flag ? 'Saved for later and flagged.' : 'Saved for later. We’ll come back to it.',
          action: phone
            ? {
                label: 'Undo',
                onClick: async () => {
                  setLocalDeferred((xs) => xs.filter((x) => x !== key));
                  flagLocally(q.left.id, q.right.id, q.flagged);
                  const back = await undeferQuestion(q.left.id, q.right.id, q.flagged);
                  if (back.error) toast({ message: `Couldn’t undo: ${back.error}` });
                },
              }
            : undefined,
        });
    });
  }

  async function unflag(f: FlaggedView) {
    flagLocally(f.left.id, f.right.id, false);
    const res = await setQuestionFlag(f.left.id, f.right.id, false);
    if (res.error) {
      flagLocally(f.left.id, f.right.id, true);
      toast({ message: `Couldn’t unflag: ${res.error}` });
    }
  }

  const opts = useMemo(() => ({ me, names, answerMode }), [me, names, answerMode]);
  const { result, busy, error, retry } = useAnalysis(merged, opts);
  const hideTierOf = hiddenTierSlot(privateTiers, role);
  const partnerName = role === 'a' ? names[1] : names[0];

  /** Every answer holds in the list (a rule); a clash with another rule goes to Conflicts. */
  function choose(q: QuestionView, winner: 'left' | 'right' | 'tie', flag = q.flagged) {
    if (flag !== q.flagged) flagLocally(q.left.id, q.right.id, flag);
    const tempId = `local-${Date.now()}`;
    const row: LocalAnswer['row'] = {
      id: tempId,
      pair_left: q.left.id,
      pair_right: q.right.id,
      winner,
      answered_by: me,
      both_agreed: answerMode === 'together',
      locked: false,
      seq: Number.MAX_SAFE_INTEGER - 1000 + local.length,
    };
    setLocal((xs) => [...xs, { tempId, row }]);
    setSaving((n) => n + 1);
    startSave(async () => {
      const res = await answer({ left: q.left.id, right: q.right.id, winner, flag }).finally(() =>
        setSaving((n) => n - 1),
      );
      if (res.error && !res.id) {
        setLocal((xs) => xs.filter((x) => x.tempId !== tempId));
        toast({ message: `Couldn’t save that answer: ${res.error}` });
        return;
      }
      setLocal((xs) =>
        xs.map((x) => (x.tempId === tempId ? { ...x, realId: res.id, row: { ...x.row, id: res.id! } } : x)),
      );
      // On phones a tap is the answer, so every answer says so and can be taken back.
      if (phone)
        toast({
          group: 'answer',
          message: winner === 'tie' ? 'Saved as too close to call.' : 'Saved.',
          action: { label: 'Undo', onClick: () => void takeBack(tempId, res.id!) },
        });
    });
  }

  /** Undo: the answer goes, and its question comes back. */
  async function takeBack(tempId: string, id: string) {
    setLocal((xs) => xs.filter((x) => x.tempId !== tempId));
    const res = await undoAnswer(id);
    if (res.error) toast({ message: res.error });
  }

  const lastMine = [...local].reverse().find((l) => l.realId);

  if (!result) {
    return error ? (
      <EngineError error={error} onRetry={retry} />
    ) : (
      <div className="glass h-96 animate-pulse" aria-label="Loading" />
    );
  }

  if (!result.hasBothLists) {
    return (
      <Empty
        title={`Waiting for ${partnerName}`}
        body={`Comparisons need both lists. Once ${partnerName} has added and ranked programs, you can start.`}
      >
        <Link href="/app/rank" className={buttonVariants({ variant: 'secondary' })}>
          Back to My Ranking
        </Link>
      </Empty>
    );
  }

  const q = result.question;
  const pct = Math.round(result.confidence * 100);
  if (phone && !specific) {
    return (
      <div className="flex flex-col gap-3">
        {error ? <EngineError error={error} onRetry={retry} stale /> : null}
        <PhoneCompareHeader
          pct={pct}
          answered={result.answered}
          done={result.done}
          hasQuestion={!!q}
          conflicts={result.conflicts.length}
          saveStatus={local.length ? (saving > 0 ? 'Saving…' : 'All answers saved.') : null}
          together={answerMode === 'together'}
        />
        {q ? (
          <PhoneQuestion
            key={`${q.left.id}#${q.right.id}`}
            q={q}
            names={names}
            hideTierOf={hideTierOf}
            partnerName={partnerName}
            partnerSlot={role === 'a' ? 2 : 1}
            busy={busy}
            details={details}
            onChoose={(winner, flag) => choose(q, winner, flag)}
            onLater={(flag) => later(q, flag)}
            onUndo={lastMine ? () => void takeBack(lastMine.tempId, lastMine.realId!) : null}
          />
        ) : (
          <NoQuestions onSpecific={toggleSpecific} />
        )}
        <div className="-mt-1 flex flex-wrap items-center justify-between gap-x-2">
          {q ? <PairDetailsToggle show={details} onChange={setDetails} /> : null}
          {q ? (
            <button
              type="button"
              onClick={toggleSpecific}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-[13.5px] font-semibold text-muted underline-offset-2 hover:text-text hover:underline"
              data-testid="specific-toggle"
            >
              <Crosshair className="h-4 w-4" aria-hidden /> Make a Specific Comparison
            </button>
          ) : null}
        </div>
        {result.flagged.length ? (
          <FlaggedList items={result.flagged} names={names} onUnflag={(f) => void unflag(f)} />
        ) : null}
        {q ? (
          <p className="text-xs text-muted">
            Every answer holds in your list. If one ever clashes with a rule or another answer, we’ll show you both and
            you choose.
          </p>
        ) : null}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      {error ? <EngineError error={error} onRetry={retry} stale /> : null}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="page-title">This or that</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            {specific
              ? 'Pick any two pairs: one program for each of you, on each side. See which one your list puts higher, and keep it, swap it or call it a tie.'
              : `Imagine you were offered both. Which pair would you rather match into? There are no wrong answers — this teaches the app how much distance matters to you${answerMode === 'together' ? ' as a couple' : ''}.`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" aria-pressed={specific} onClick={toggleSpecific} data-testid="specific-toggle">
            {specific ? (
              <>
                <ArrowLeft className="h-4 w-4" aria-hidden /> Back to Suggested Questions
              </>
            ) : (
              <>
                <Crosshair className="h-4 w-4" aria-hidden /> Make a Specific Comparison
              </>
            )}
          </Button>
        </div>
      </div>

      <div className="glass p-4 sm:p-5">
        <div className="flex items-baseline justify-between text-sm">
          <span className="font-medium">List confidence</span>
          <span className="font-mono tabular-nums text-muted" data-testid="confidence">
            {pct}%
          </span>
        </div>
        <div
          className="mt-2 h-2.5 overflow-hidden rounded-full bg-text/8"
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="List confidence"
        >
          <div
            className="h-full rounded-full bg-[linear-gradient(90deg,var(--partner-1),var(--partner-2))] transition-[width] duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-muted">
          {result.answered} answer{result.answered === 1 ? '' : 's'} so far.
          {result.done ? (
            <>
              {' '}
              Your list is in good shape. You can stop here{q ? ' or keep answering' : ''}. Next:{' '}
              <Link href="/app/conflicts" className="font-medium text-accent underline-offset-2 hover:underline">
                resolve conflicts{result.conflicts.length ? ` (${result.conflicts.length})` : ''}
              </Link>
              .
            </>
          ) : (
            ' Your full list is ready on the Final list step at any time; more answers just sharpen it.'
          )}
          {local.length ? (
            <span className="ml-1" aria-live="polite" data-testid="save-status">
              {saving > 0 ? 'Saving…' : 'All answers saved.'}
            </span>
          ) : null}
        </p>
      </div>

      {!specific && q ? <HowToAnswer defaultOpen={result.answered < 5} /> : null}

      {specific ? (
        <SpecificComparison
          data={data}
          me={me}
          names={names}
          answerMode={answerMode}
          hideTierOf={hideTierOf}
          initialA={initialA}
          initialB={initialB}
        />
      ) : q ? (
        <QuestionBlock
          key={`${q.left.id}#${q.right.id}`}
          q={q}
          names={names}
          hideTierOf={hideTierOf}
          partnerName={partnerName}
          busy={busy}
          onChoose={(winner, flag) => choose(q, winner, flag)}
          onLater={(flag) => later(q, flag)}
          undo={
            lastMine ? (
              <Button variant="ghost" onClick={() => void takeBack(lastMine.tempId, lastMine.realId!)}>
                <Undo2 className="h-4 w-4" aria-hidden /> Undo Last
              </Button>
            ) : null
          }
        />
      ) : (
        <NoQuestions onSpecific={toggleSpecific} />
      )}

      {!specific && result.flagged.length ? (
        <FlaggedList items={result.flagged} names={names} onUnflag={(f) => void unflag(f)} />
      ) : null}
    </div>
  );
}

function NoQuestions({ onSpecific }: { onSpecific: () => void }) {
  return (
    <Empty
      title="No more questions for now"
      body="Nothing useful is left to ask. Your rules and answers settle your list, and the app is confident about the rest. You can still compare any two pairs yourself."
    >
      <Link href="/app/conflicts" className={buttonVariants()}>
        Check Conflicts
      </Link>
      <Button variant="secondary" onClick={onSpecific}>
        Make a Specific Comparison
      </Button>
    </Empty>
  );
}

/** Questions flagged to discuss, with where each one stands. */
function FlaggedList({
  items,
  names,
  onUnflag,
}: {
  items: FlaggedView[];
  names: [string, string];
  onUnflag: (f: FlaggedView) => void;
}) {
  const status = (f: FlaggedView) =>
    f.answer === 'left' || f.answer === 'right' ? (
      <>
        You chose <PairChip pair={f.answer === 'left' ? f.left : f.right} names={names} />.
      </>
    ) : f.answer === 'tie' ? (
      'Too close to call.'
    ) : f.deferred ? (
      'Saved for later.'
    ) : (
      'Not answered yet.'
    );
  return (
    <section aria-labelledby="flagged-title" className="glass p-4 sm:p-5" data-testid="flagged">
      <h2 id="flagged-title" className="card-title flex items-center gap-2">
        <Flag className="h-4 w-4 text-warn" aria-hidden /> Flagged to discuss ({items.length})
      </h2>
      <ul className="mt-3 flex flex-col gap-2">
        {items.map((f) => (
          <li key={f.key} className="glass-row flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
            <div className="min-w-0 text-sm">
              <p className="flex flex-wrap items-center gap-1.5">
                <PairChip pair={f.left} names={names} /> <span className="text-muted">or</span>{' '}
                <PairChip pair={f.right} names={names} />
              </p>
              <p className="mt-1 text-xs text-muted">{status(f)}</p>
            </div>
            <div className="flex gap-1">
              <Link
                href={`/app/compare?mode=specific&a=${encodeURIComponent(f.left.id)}&b=${encodeURIComponent(f.right.id)}`}
                className={buttonVariants({ variant: 'ghost', size: 'sm' })}
              >
                <Crosshair className="h-4 w-4" aria-hidden /> Compare
              </Link>
              <Button variant="ghost" size="sm" onClick={() => onUnflag(f)}>
                Unflag
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Empty({ title, body, children }: { title: string; body: string; children?: React.ReactNode }) {
  return (
    <div className="glass flex flex-col items-center gap-3 border-dashed p-10 text-center">
      <p className="card-title">{title}</p>
      <p className="max-w-md text-sm text-muted">{body}</p>
      {children}
    </div>
  );
}
