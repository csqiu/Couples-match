'use client';
import type { CoupleData } from '@pairwise/db';
import { ArrowRight, Check, CircleCheck, Undo2 } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useToast } from '@/components/ui/toast';
import type { ConflictView } from '@/lib/analysis';
import { cn } from '@/lib/cn';
import { useAnalysis } from '@/lib/use-analysis';
import { EngineError } from '@/components/engine-error';
import { PairLarge, PairTile } from '@/components/pair';
import { answerAgain, bringBackLink, resolveCycle, resolveDisagreement, undoCycle } from './actions';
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
    !!focus && (c.links?.some((l) => l.from === focus || l.to === focus) || c.left?.id === focus || c.right?.id === focus);
  const conflicts = useMemo(() => {
    const list = result?.conflicts ?? [];
    return [...list.filter(involves), ...list.filter((c) => !involves(c))];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result, focus]);
  const [pending, setPending] = useState<string | null>(null);
  const toast = useToast();
  const hideTierOf = privateTiers ? (role === 'a' ? 1 : 0) : null;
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

  async function run<R extends { error?: string }>(id: string, fn: () => Promise<R>, ok: string, undo?: (res: R) => (() => Promise<{ error?: string }>) | undefined) {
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
    if (c.kind === 'disagreement') return run(c.id, () => resolveDisagreement(c.left!.id, c.right!.id, winner), said);
    return run(c.id, () => answerAgain(c.comparisonIds![0], winner), said);
  }

  if (!result) return error ? <EngineError error={error} onRetry={retry} /> : <div className="glass h-64 animate-pulse" aria-label="Loading" />;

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
        <Link href="/app/compare" className={buttonVariants({ variant: 'secondary' })}>Back to questions</Link>
      </div>

      {conflicts.length === 0 ? (
        <div className="glass flex flex-col items-center gap-3 p-10 text-center" role="status">
          <CircleCheck className="h-8 w-8 text-accent" aria-hidden />
          <p className="card-title">No conflicts</p>
          <p className="max-w-md text-sm text-muted">Everything you’ve said fits together. The final list comes next.</p>
          <Link href="/app/list" className={buttonVariants({ className: 'mt-1' })} data-testid="to-final-list">
            Go to the final list <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      ) : (
        <ul className="flex flex-col gap-4" data-testid="conflicts">
          {conflicts.map((c) => (
            <li key={c.id}>
              <Card tone="strong" className={cn(busy || pending === c.id ? 'opacity-60' : '', involves(c) && 'ring-2 ring-warn/60')}>
                {involves(c) ? <p className="eyebrow mb-2 text-warn">The move you just made</p> : null}
                <h2 className="card-title mb-3">{TITLES[c.kind]}</h2>
                {c.kind === 'cycle' && c.links ? (
                  <CycleRanker
                    links={c.links}
                    names={names}
                    disabled={!!pending}
                    onSave={(plan) =>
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
                      )
                    }
                  />
                ) : null}

                {(c.kind === 'surprising_answer' || c.kind === 'disagreement') && c.left && c.right ? (
                  // A plain "this or that": no "you picked this" tags, just the two pairs again.
                  <div className="flex flex-col gap-4">
                    <p className="text-sm text-muted">
                      {c.kind === 'disagreement'
                        ? `You and ${partnerName} answered this one differently. Which would you rather match into, together?`
                        : 'One more look at this one: which would you rather match into?'}
                    </p>
                    <div className="grid gap-4 md:grid-cols-[1fr_auto_1fr] md:items-stretch">
                      {(['left', 'right'] as const).map((side, i) => (
                        <Fragment key={side}>
                          {i === 1 ? (
                            <div className="flex items-center justify-center">
                              <span className="glass glass-strong flex h-[52px] w-[52px] items-center justify-center rounded-full font-display text-base font-semibold text-muted">or</span>
                            </div>
                          ) : null}
                          <PairLarge
                            pair={side === 'left' ? c.left! : c.right!}
                            names={names}
                            hideTierOf={hideTierOf}
                            map={false}
                            action={
                              <Button className="w-full" disabled={!!pending} onClick={() => choose(c, side)}>
                                <Check className="h-4 w-4" aria-hidden /> Choose this pair
                              </Button>
                            }
                          />
                        </Fragment>
                      ))}
                    </div>
                    <Button variant="secondary" className="self-end" disabled={!!pending} onClick={() => choose(c, 'tie')}>
                      Too close to call
                    </Button>
                  </div>
                ) : null}
              </Card>
            </li>
          ))}
        </ul>
      )}

      {result.setAside.length ? (
        <Card className="flex flex-col gap-3" data-testid="set-aside">
          <div>
            <h2 className="card-title">Set aside</h2>
            <p className="mt-0.5 text-sm text-muted">
              Answers and rules an order you chose set aside. They no longer order your list. Bring one back if you change your mind
              (if it still clashes, the circle comes back here).
            </p>
          </div>
          <ul className="flex flex-col gap-2">
            {result.setAside.map((a) => (
              <li key={`${a.higher}>${a.lower}`} className="glass-row flex flex-col gap-2 px-3 py-3 sm:px-4">
                <span className="grid items-center gap-2 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:gap-3">
                  {a.higherPair ? <PairTile pair={a.higherPair} /> : <span className="text-sm text-muted">A pair no longer on your lists</span>}
                  <span className="flex items-center gap-1.5 text-muted md:flex-col md:gap-0.5" aria-hidden>
                    <span className="eyebrow">above</span>
                    <ArrowRight className="h-4 w-4 rotate-90 md:rotate-0" />
                  </span>
                  {a.lowerPair ? <PairTile pair={a.lowerPair} /> : <span className="text-sm text-muted">A pair no longer on your lists</span>}
                </span>
                <span className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                  <span className="flex min-w-0 flex-col gap-1 sm:flex-row sm:gap-2">
                    <span className="eyebrow shrink-0 text-muted sm:mt-[3px]">{a.source.label}</span>
                    <span className="min-w-0 text-muted">{a.source.detail}</span>
                  </span>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={!!pending}
                    onClick={() => run(`aside:${a.higher}>${a.lower}`, () => bringBackLink(a.higher, a.lower), 'Brought it back.')}
                  >
                    <Undo2 className="h-4 w-4" aria-hidden /> Bring back
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </div>
  );
}
