'use client';
import type { CoupleData } from '@pairwise/db';
import { ArrowRight, Check, ChevronDown, CircleCheck, Undo2 } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useToast } from '@/components/ui/toast';
import { hiddenTierSlot } from '@/lib/private-tiers';
import type { ConflictView, LinkView, SetAsideView } from '@/lib/analysis';
import { cn } from '@/lib/cn';
import { useAnalysis } from '@/lib/use-analysis';
import { EngineError } from '@/components/engine-error';
import { PairChip, PairLarge } from '@/components/pair';
import { PairDetailsToggle } from '@/components/pair-compact';
import { useIsPhone } from '@/lib/use-is-phone';
import { usePairDetails } from '@/lib/use-pair-details';
import {
  answerAgain,
  bringBackLinks,
  removeAnswer,
  resolveCycle,
  resolveDisagreement,
  undoAnswerAgain,
  undoCycle,
} from './actions';
import { PhoneChoice, PhoneConflictHeader, PhoneCycle } from './phone-conflicts';
import { CycleRanker } from './cycle-ranker';

const TITLES: Record<ConflictView['kind'], string> = {
  cycle: 'Put these pairs in order',
  surprising_answer: 'Which would you rather?',
  disagreement: 'Decide this one together',
};

export function ConflictsView({
  data,
  me,
  names,
  role,
  answerMode,
  privateTiers,
}: {
  data: CoupleData;
  me: string;
  names: [string, string];
  role: 'a' | 'b';
  answerMode: 'together' | 'separately';
  privateTiers: boolean;
}) {
  const opts = useMemo(() => ({ me, names, answerMode }), [me, names, answerMode]);
  const { result, busy, error, retry } = useAnalysis(data, opts);
  // Arriving from a move that clashes (final list): that conflict first, and marked.
  const focus = useSearchParams().get('pair');
  const involves = (c: ConflictView) =>
    !!focus &&
    (c.links?.some((l) => l.from === focus || l.to === focus) || c.left?.id === focus || c.right?.id === focus);
  const conflicts = useMemo(() => {
    const list = result?.conflicts ?? [];
    return [...list.filter(involves), ...list.filter((c) => !involves(c))];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result, focus]);
  const [pending, setPending] = useState<string | null>(null);
  const toast = useToast();
  // Phones show one conflict at a time (DECISIONS #181).
  const phone = useIsPhone();
  const [details, setDetails] = usePairDetails();
  const [index, setIndex] = useState(0);
  const hideTierOf = hiddenTierSlot(privateTiers, role);
  const partnerName = role === 'a' ? names[1] : names[0];

  // A card stays locked after its action until the recalculated conflicts arrive, so a second
  // tap can't act on a circle that's already been broken (bug log #34).
  const settledFrom = useRef<unknown>(null);
  useEffect(() => {
    if (!pending || settledFrom.current === null || result === settledFrom.current || busy) return;
    setPending(null);
    settledFrom.current = null;
  }, [pending, result, busy]);
  useEffect(() => {
    if (!pending) return;
    const t = setTimeout(() => setPending(null), 12_000); // never stuck if nothing comes back
    return () => clearTimeout(t);
  }, [pending]);

  async function run<R extends { error?: string }>(
    id: string,
    fn: () => Promise<R>,
    ok: string,
    undo?: (res: R) => (() => Promise<{ error?: string }>) | undefined,
  ) {
    setPending(id);
    settledFrom.current = null;
    const res = await fn();
    if (res.error) {
      setPending(null);
      return toast({ message: `Couldn’t save: ${res.error}` });
    }
    settledFrom.current = result; // unlock once a newer result than this one lands
    const back = undo?.(res);
    toast({
      message: ok,
      action: back
        ? {
            label: 'Undo',
            onClick: async () => {
              const r = await back();
              toast({ message: r.error ? `Couldn’t undo: ${r.error}` : 'Put back.' });
            },
          }
        : undefined,
    });
  }

  /** "Which would you rather?" on a conflicting or doubtful answer, answered like any this or that. */
  function choose(c: ConflictView, winner: 'left' | 'right' | 'tie') {
    const said = winner === 'tie' ? 'Saved as too close to call.' : 'Saved.';
    if (c.kind === 'disagreement')
      return run(
        c.id,
        () => resolveDisagreement(c.left!.id, c.right!.id, winner),
        said,
        // Taking the shared answer back reopens the disagreement.
        (res) => (res.id ? () => removeAnswer(res.id!) : undefined),
      );
    return run(
      c.id,
      () => answerAgain(c.comparisonIds![0], winner),
      said,
      (res) => (res.undo ? () => undoAnswerAgain(res.undo!) : undefined),
    );
  }

  const saveOrder = (c: ConflictView, plan: { order: string[]; drop: LinkView[]; keep: LinkView[] }) =>
    run(
      c.id,
      () =>
        resolveCycle({
          order: plan.order,
          drop: plan.drop.map((l) => ({ from: l.from, to: l.to, reasons: l.reasons })),
          keep: plan.keep.map((l) => ({ from: l.from, to: l.to })),
        }),
      'Saved your order.',
      (res) => (res.undo ? () => undoCycle(res.undo!) : undefined),
    );
  const choiceText = (c: ConflictView, tap: boolean) =>
    c.kind === 'disagreement'
      ? `You and ${partnerName} answered this one differently. ${tap ? 'Tap the pair you’d' : 'Which would you'} rather match into, together${tap ? '.' : '?'}`
      : `One more look at this one: ${tap ? 'tap the pair you’d rather match into.' : 'which would you rather match into?'}`;

  if (!result)
    return error ? (
      <EngineError error={error} onRetry={retry} />
    ) : (
      <div className="glass h-64 animate-pulse" aria-label="Loading" />
    );

  const exceptions = (collapsed: boolean) =>
    result.setAside.length ? (
      <ExceptionsCard
        items={result.setAside}
        names={names}
        partnerName={partnerName}
        disabled={!!pending}
        run={run}
        collapsed={collapsed}
      />
    ) : null;

  if (phone && conflicts.length) {
    // Resolving a conflict takes it off the list, so the same place now holds the next one.
    const at = Math.min(index, conflicts.length - 1);
    const c = conflicts[at];
    const locked = !!pending;
    const choice = (c.kind === 'surprising_answer' || c.kind === 'disagreement') && c.left && c.right;
    return (
      <div className="flex flex-col gap-3" data-testid="conflicts">
        {error ? <EngineError error={error} onRetry={retry} stale /> : null}
        <PhoneConflictHeader
          title={TITLES[c.kind]}
          at={at}
          count={conflicts.length}
          justMoved={involves(c)}
          onGo={setIndex}
        />
        <div className={cn('transition-opacity', (busy || pending === c.id) && 'opacity-60')}>
          {c.kind === 'cycle' && c.links ? (
            <PhoneCycle
              key={c.id}
              links={c.links}
              names={names}
              disabled={locked}
              onSave={(plan) => saveOrder(c, plan)}
            />
          ) : null}
          {choice ? (
            <PhoneChoice
              key={c.id}
              text={choiceText(c, true)}
              left={c.left!}
              right={c.right!}
              names={names}
              hideTierOf={hideTierOf}
              details={details}
              disabled={locked}
              onChoose={(winner) => void choose(c, winner)}
            />
          ) : null}
        </div>
        {choice ? <PairDetailsToggle show={details} onChange={setDetails} className="-my-1 self-start" /> : null}
        {exceptions(true)}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {error ? <EngineError error={error} onRetry={retry} stale /> : null}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="page-title">Resolve conflicts</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Places where your answers and rules can’t all be true at once, or where you two disagree. Nothing is ever
            changed without you.
          </p>
        </div>
        <Link href="/app/compare" className={buttonVariants({ variant: 'secondary', className: 'max-sm:hidden' })}>
          Back to Questions
        </Link>
      </div>

      {conflicts.length === 0 ? (
        <div className="glass flex flex-col items-center gap-3 p-10 text-center" role="status">
          <CircleCheck className="h-8 w-8 text-accent" aria-hidden />
          <p className="card-title">No conflicts</p>
          <p className="max-w-md text-sm text-muted">
            Everything you’ve said fits together. The final list comes next.
          </p>
          <Link href="/app/list" className={buttonVariants({ className: 'mt-1' })} data-testid="to-final-list">
            Go to the Final List <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      ) : (
        <ul className="flex flex-col gap-4" data-testid="conflicts">
          {conflicts.map((c) => (
            <li key={c.id}>
              <Card
                tone="strong"
                className={cn(busy || pending === c.id ? 'opacity-60' : '', involves(c) && 'ring-2 ring-warn/60')}
              >
                {involves(c) ? <p className="eyebrow mb-2 text-warn">The move you just made</p> : null}
                <h2 className="card-title mb-3">{TITLES[c.kind]}</h2>
                {c.kind === 'cycle' && c.links ? (
                  <CycleRanker
                    links={c.links}
                    names={names}
                    disabled={!!pending}
                    onSave={(plan) => saveOrder(c, plan)}
                  />
                ) : null}

                {(c.kind === 'surprising_answer' || c.kind === 'disagreement') && c.left && c.right ? (
                  // A plain "this or that": no "you picked this" tags, just the two pairs again.
                  <div className="flex flex-col gap-4">
                    <p className="text-sm text-muted">{choiceText(c, false)}</p>
                    <div className="grid gap-4 md:grid-cols-[1fr_auto_1fr] md:items-stretch">
                      {(['left', 'right'] as const).map((side, i) => (
                        <Fragment key={side}>
                          {i === 1 ? (
                            <div className="flex items-center justify-center">
                              <span className="glass glass-strong flex h-[52px] w-[52px] items-center justify-center rounded-full font-display text-base font-semibold text-muted">
                                or
                              </span>
                            </div>
                          ) : null}
                          <PairLarge
                            pair={side === 'left' ? c.left! : c.right!}
                            names={names}
                            hideTierOf={hideTierOf}
                            map={false}
                            action={
                              <Button className="w-full" disabled={!!pending} onClick={() => choose(c, side)}>
                                <Check className="h-4 w-4" aria-hidden /> Choose This Pair
                              </Button>
                            }
                          />
                        </Fragment>
                      ))}
                    </div>
                    <Button
                      variant="secondary"
                      className="self-end"
                      disabled={!!pending}
                      onClick={() => choose(c, 'tie')}
                    >
                      Too Close to Call
                    </Button>
                  </div>
                ) : null}
              </Card>
            </li>
          ))}
        </ul>
      )}

      {exceptions(false)}
    </div>
  );
}

/**
 * "Exceptions you've made" (bug log #47): rules and answers overridden while resolving
 * conflicts, each for one pair of pairs. Grouped by the rule, collapsed, each with who and
 * when; any or all can apply again.
 */
function ExceptionsCard({
  items,
  names,
  partnerName,
  disabled,
  run,
  collapsed = false,
}: {
  items: SetAsideView[];
  names: [string, string];
  partnerName: string;
  disabled: boolean;
  run: (id: string, fn: () => Promise<{ error?: string }>, ok: string) => Promise<void>;
  /** Phones: one closed row that opens to the same list. */
  collapsed?: boolean;
}) {
  const groups = new Map<string, SetAsideView[]>();
  for (const a of items) groups.set(a.rule, [...(groups.get(a.rule) ?? []), a]);
  const who = (a: SetAsideView) => (a.by === 'me' ? 'you' : a.by === 'partner' ? partnerName : null);
  const when = (iso: string | null) =>
    iso ? new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : null;
  const intro =
    'While resolving conflicts, you let these pairs break a rule or an answer. Each exception applies only to the two pairs shown. Bring one back to apply the rule again; if it still clashes with something, the conflict comes back above.';
  const rules = (
    <>
      {[...groups].map(([rule, list]) => (
        <details key={rule} className="group rounded-[16px] border border-border bg-surface/60">
          <summary className="flex min-h-12 cursor-pointer list-none flex-wrap items-center justify-between gap-2 px-4 py-2">
            <span className="flex items-center gap-2 font-medium">
              <ChevronDown className="h-4 w-4 text-muted transition-transform group-open:rotate-180" aria-hidden />
              {rule}{' '}
              <span className="font-normal text-muted">
                · {list.length} exception{list.length === 1 ? '' : 's'}
              </span>
            </span>
            <Button
              size="sm"
              variant="secondary"
              disabled={disabled}
              onClick={(e) => {
                e.preventDefault();
                void run(
                  `aside:${rule}`,
                  () => bringBackLinks(list.map((a) => ({ higher: a.higher, lower: a.lower }))),
                  `${rule} applies again.`,
                );
              }}
            >
              <Undo2 className="h-4 w-4" aria-hidden /> Bring {list.length === 1 ? 'It' : 'All'} Back
            </Button>
          </summary>
          <ul className="flex flex-col gap-2 px-4 pb-3">
            {list.map((a) => (
              <li
                key={`${a.higher}>${a.lower}`}
                className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2 text-[13px]"
              >
                <span className="min-w-0 flex-1 leading-loose">
                  {a.higherPair ? <PairChip pair={a.higherPair} names={names} /> : 'A pair no longer on your lists'}{' '}
                  above {a.lowerPair ? <PairChip pair={a.lowerPair} names={names} /> : 'a pair no longer on your lists'}
                  {who(a) || when(a.at) ? (
                    <span className="block text-xs text-muted">
                      Overridden{who(a) ? ` by ${who(a)}` : ''}
                      {when(a.at) ? ` on ${when(a.at)}` : ''}.
                    </span>
                  ) : null}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={disabled}
                  onClick={() =>
                    void run(
                      `aside:${a.higher}>${a.lower}`,
                      () => bringBackLinks([{ higher: a.higher, lower: a.lower }]),
                      'Applies again.',
                    )
                  }
                >
                  <Undo2 className="h-4 w-4" aria-hidden /> Bring Back
                </Button>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </>
  );
  if (collapsed)
    return (
      <details className="group glass" data-testid="set-aside">
        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 text-sm font-medium">
          <ChevronDown className="h-4 w-4 text-muted transition-transform group-open:rotate-180" aria-hidden />
          Exceptions you’ve made <span className="font-normal text-muted">({items.length})</span>
        </summary>
        <div className="flex flex-col gap-3 px-4 pb-4">
          <p className="text-sm text-muted">{intro}</p>
          {rules}
        </div>
      </details>
    );
  return (
    <Card className="flex flex-col gap-3" data-testid="set-aside">
      <div>
        <h2 className="card-title">Exceptions you’ve made</h2>
        <p className="mt-0.5 text-sm text-muted">{intro}</p>
      </div>
      {rules}
    </Card>
  );
}
