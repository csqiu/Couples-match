'use client';
/**
 * Resolve conflicts on a phone (docs/phone-compare-conflicts-spec.md, part 4): one conflict
 * per screen, arrows instead of dragging, and a tap on a pair is the choice. DECISIONS #181.
 */
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';
import { arrayMove } from '@dnd-kit/sortable';
import { PairChip, PairNames } from '@/components/pair';
import { PairCompact, PairOr } from '@/components/pair-compact';
import { Button } from '@/components/ui/button';
import type { LinkView, PairView } from '@/lib/analysis';
import { dropSummary } from '@/lib/cycle-order';
import { useCycleOrder } from './cycle-ranker';

/** "Conflict 1 of 2", the conflict's title, and Back and Next when there is more than one. */
export function PhoneConflictHeader({
  title,
  at,
  count,
  justMoved,
  onGo,
}: {
  title: string;
  /** 0-based. */
  at: number;
  count: number;
  /** This conflict is about the move the couple just made on the final list. */
  justMoved: boolean;
  onGo: (to: number) => void;
}) {
  return (
    <div className="flex items-end justify-between gap-2">
      <div className="min-w-0">
        {justMoved ? <p className="eyebrow mb-1.5 text-warn">The move you just made</p> : null}
        {count > 1 ? (
          <p className="eyebrow mb-1.5 text-muted" aria-live="polite" data-testid="conflict-count">
            Conflict {at + 1} of {count}
          </p>
        ) : null}
        <h1 className="page-title text-[22px]">{title}</h1>
      </div>
      {count > 1 ? (
        <div className="flex shrink-0 items-center gap-1">
          <Button
            variant="secondary"
            size="icon"
            aria-label="Previous conflict"
            disabled={at === 0}
            onClick={() => onGo(at - 1)}
          >
            <ChevronLeft className="h-5 w-5" aria-hidden />
          </Button>
          <Button
            variant="secondary"
            size="icon"
            aria-label="Next conflict"
            disabled={at === count - 1}
            onClick={() => onGo(at + 1)}
          >
            <ChevronRight className="h-5 w-5" aria-hidden />
          </Button>
        </div>
      ) : null}
    </div>
  );
}

const ARROW =
  'flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] text-muted hover:bg-glass-strong disabled:opacity-30';

/** A circle on a phone: move pairs with the arrows, see what the order sets aside, save. */
export function PhoneCycle({
  links,
  names,
  disabled,
  onSave,
}: {
  links: LinkView[];
  names: [string, string];
  disabled: boolean;
  onSave: (plan: { order: string[]; drop: LinkView[]; keep: LinkView[] }) => void;
}) {
  const { views, order, setOrder, plan } = useCycleOrder(links);
  const move = (from: number, to: number) => setOrder((o) => arrayMove(o, from, to));
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted">
        Your answers and rules put these {order.length} pairs in a circle, so they can’t all be true. Put them in the
        order you want, best first, then save.
      </p>
      <ol className="flex flex-col gap-2" data-testid="cycle-order">
        {order.map((id, i) => {
          const pair = views.get(id)?.pair;
          return (
            <li key={id} className="glass-row flex items-center gap-2 py-1.5 pr-1 pl-3">
              <span className="w-4 shrink-0 text-right font-mono text-[15px] font-semibold tabular-nums text-plum-deep">
                {i + 1}
              </span>
              <span className="min-w-0 flex-1">
                {pair ? (
                  <>
                    <PairNames pair={pair} />
                    <span className="block text-xs text-muted">{distanceLine(pair)}</span>
                  </>
                ) : (
                  <span className="text-sm text-muted">A pair no longer on your lists</span>
                )}
              </span>
              <button
                type="button"
                className={ARROW}
                disabled={disabled || i === 0}
                onClick={() => move(i, i - 1)}
                aria-label={`Move pair ${i + 1} up`}
              >
                <ChevronUp className="h-5 w-5" aria-hidden />
              </button>
              <button
                type="button"
                className={ARROW}
                disabled={disabled || i === order.length - 1}
                onClick={() => move(i, i + 1)}
                aria-label={`Move pair ${i + 1} down`}
              >
                <ChevronDown className="h-5 w-5" aria-hidden />
              </button>
            </li>
          );
        })}
      </ol>
      <details
        className="group rounded-[14px] border border-border bg-surface-2/70 text-[13px]"
        data-testid="cycle-drop"
      >
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3.5 py-2" aria-live="polite">
          <ChevronDown className="h-4 w-4 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden />
          <span className="font-medium">{dropSummary(plan.drop.map((l) => l.source.label))}</span>
        </summary>
        <ul className="flex flex-col gap-1.5 px-3.5">
          {plan.drop.map((l) => (
            <li key={`${l.from}>${l.to}`} className="flex flex-wrap items-center gap-1.5">
              <span className="eyebrow text-muted">{l.source.label}</span>
              {l.fromPair ? <PairChip pair={l.fromPair} names={names} /> : null}
              <span className="text-muted">over</span>
              {l.toPair ? <PairChip pair={l.toPair} names={names} /> : null}
            </li>
          ))}
        </ul>
        <p className="px-3.5 pt-2 pb-3 text-xs text-muted">
          You can undo right after saving. What you set aside is also listed under “Exceptions you’ve made”, where you
          can bring it back.
        </p>
      </details>
      <Button
        className="w-full"
        disabled={disabled}
        onClick={() => onSave({ order, drop: plan.drop, keep: plan.keep })}
        data-testid="cycle-save"
      >
        Save This Order
      </Button>
    </div>
  );
}

function distanceLine(pair: PairView): string {
  return pair.distanceMi == null ? pair.bandLabel : `${pair.bandLabel} · ${Math.round(pair.distanceMi)} mi`;
}

/** A disagreement or a second look on a phone: tap the pair, or call it too close. */
export function PhoneChoice({
  text,
  left,
  right,
  names,
  hideTierOf,
  details,
  disabled,
  onChoose,
}: {
  text: string;
  left: PairView;
  right: PairView;
  names: [string, string];
  hideTierOf: 0 | 1 | null;
  details: boolean;
  disabled: boolean;
  onChoose: (winner: 'left' | 'right' | 'tie') => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted">{text}</p>
      <div className="flex flex-col gap-2.5">
        <PairCompact
          pair={left}
          names={names}
          hideTierOf={hideTierOf}
          details={details}
          disabled={disabled}
          onChoose={() => onChoose('left')}
        />
        <PairOr />
        <PairCompact
          pair={right}
          names={names}
          hideTierOf={hideTierOf}
          details={details}
          disabled={disabled}
          onChoose={() => onChoose('right')}
        />
      </div>
      <Button variant="secondary" className="w-full" disabled={disabled} onClick={() => onChoose('tie')}>
        Too Close to Call
      </Button>
    </div>
  );
}
