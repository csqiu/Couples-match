'use client';
import { NRMP_RULES } from '@pairwise/engine';
import { CircleAlert, CircleCheck } from 'lucide-react';
import { ProgramChip } from '@/components/pair';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Switch } from '@/components/ui/switch';
import {
  RANK_LIMIT,
  type checklistFor,
  type feesFor,
  type FinalList,
  type ListOrder,
  type Trade,
} from '@/lib/final-list';

// The cards beside the final list. They only display; saving stays in ListView.

/** List length, the order rows are shown in, and whether No Match rows stay locked at the end. */
export function ListSettingsCard({
  result,
  rowCount,
  names,
  onLength,
  onOrder,
  onNoMatchLocked,
}: {
  result: FinalList;
  /** Rows on the list, including pairs added by hand. */
  rowCount: number;
  names: [string, string];
  onLength: (length: number) => void;
  onOrder: (order: ListOrder) => void;
  onNoMatchLocked: (locked: boolean) => void;
}) {
  return (
    <Card className="flex flex-col gap-4 p-4 sm:p-4">
      <Field
        label={`List length: ${result.target} rank${result.target === 1 ? '' : 's'}`}
        htmlFor="length"
        hint={`Pairs where you both match, then the No Match rows. NRMP allows ${RANK_LIMIT}.${
          rowCount !== result.target ? ` Pairs you added make it ${rowCount}.` : ''
        }`}
      >
        <input
          id="length"
          type="range"
          min={result.minTarget}
          max={result.maxTarget}
          value={result.target}
          onChange={(e) => onLength(Number(e.target.value))}
          className="w-full accent-[var(--action)]"
        />
      </Field>
      <Field
        label="Show the list in"
        htmlFor="list-order"
        hint={
          result.order === 'engine'
            ? 'The engine’s own order.'
            : `Rows whose order can’t change where you match are sorted to read easily${result.tidied ? ` (${result.tidied} moved)` : ''}. The outcome is exactly the same.`
        }
      >
        <select
          id="list-order"
          className="min-h-[46px] w-full rounded-[14px] border border-border bg-glass-strong px-3.5 text-[15px] focus-visible:outline-action"
          value={result.order}
          onChange={(e) => onOrder(e.target.value as ListOrder)}
        >
          <option value="partner1">{names[0]}’s order first</option>
          <option value="partner2">{names[1]}’s order first</option>
          <option value="balanced">Both ranks together</option>
          <option value="engine">Engine order (no tidying)</option>
        </select>
      </Field>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor="nm-lock" className="text-sm">
          <span className="font-medium">Keep No Match rows at the end</span>
          <span className="block text-xs text-muted">
            Locked in order: {names[0]} matches first, then {names[1]}.
          </span>
        </label>
        <Switch
          id="nm-lock"
          label="Keep No Match rows locked at the end"
          checked={result.noMatchLocked}
          onChange={onNoMatchLocked}
        />
      </div>
    </Card>
  );
}

export function FeesCard({ fees, names }: { fees: NonNullable<ReturnType<typeof feesFor>>; names: [string, string] }) {
  return (
    <Card className="p-4 sm:p-4" data-testid="fees">
      <h2 className="small-title mb-2">Fee estimate</h2>
      <dl className="flex flex-col gap-3 text-sm">
        {fees.partners.map((p, k) => (
          <div key={k}>
            <dt className="font-medium">
              {names[k]}: <span className="font-mono">${p.totalUsd}</span>
            </dt>
            <dd className="text-xs text-muted">
              {p.uniqueCodes} unique program codes ({NRMP_RULES.includedUniqueCodes} included) · extra ranks $
              {p.extraRankFeeUsd} · list length ${p.lengthFeeUsd} · couples fee ${p.couplesFeeUsd}
            </dd>
          </div>
        ))}
      </dl>
      {fees.tierWarning ? (
        <p className="mt-3 rounded-[12px] bg-warn-soft/85 px-3 py-2 text-xs text-warn">
          Cutting {fees.tierWarning.pairsToCut} pair{fees.tierWarning.pairsToCut === 1 ? '' : 's'} would save $
          {fees.tierWarning.saveUsdPerPartner} each.
        </p>
      ) : null}
      <p className="mt-3 text-xs text-muted">
        Estimate only, from rules not yet verified against nrmp.org. Base registration fees not included.
      </p>
    </Card>
  );
}

/** "Before you certify in R3". */
export function ChecklistCard({ checklist }: { checklist: ReturnType<typeof checklistFor> }) {
  return (
    <Card className="p-4 sm:p-4" data-testid="checklist">
      <h2 className="small-title mb-2">Before you certify in R3</h2>
      <ul className="flex flex-col gap-2 text-sm">
        {checklist.map((c) => (
          <li key={c.label} className="flex gap-2">
            {c.ok ? (
              <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-label="Done" />
            ) : (
              <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-warn" aria-label="To do" />
            )}
            <span>
              {c.label}
              {c.detail ? <span className="block text-xs text-muted">{c.detail}</span> : null}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** "What you're trading": rows where one partner takes a lower-ranked program, and why. */
export function TradesCard({ trades, names }: { trades: Trade[]; names: [string, string] }) {
  return (
    <Card tone="strong" className="p-4 sm:p-4" data-testid="trades">
      <h2 className="small-title">What you’re trading</h2>
      <p className="mt-0.5 mb-3 text-xs text-muted">
        Rows where one of you gets a program you ranked lower, and what you get for it.
      </p>
      <ul className="flex flex-col gap-3 text-[13px] leading-relaxed">
        {trades.map((t) => (
          <TradeLine key={`${t.rank}-${t.partner}`} t={t} names={names} />
        ))}
      </ul>
    </Card>
  );
}

const mi = (n: number | null) => (n == null ? null : `${Math.round(n).toLocaleString()} mi`);

/**
 * One trade, as a choice the row makes: "If Sam goes to X, Alex goes to A rather than B",
 * then what that gets them (closer together), or that answers and rules put it first.
 */
function TradeLine({ t, names }: { t: Trade; names: [string, string] }) {
  const k = t.partner;
  const o = (1 - k) as 0 | 1;
  const who = names[k];
  return (
    <li className="border-l-2 border-border pl-3">
      <p>
        <span className="font-mono font-semibold text-plum-deep">#{t.rank}</span>{' '}
        {t.other ? (
          <>
            If {names[o]} goes to <ProgramChip side={t.other} slot={o} />,{' '}
          </>
        ) : (
          <>If {names[o]} doesn’t match, </>
        )}
        {who} goes to <ProgramChip side={t.got} slot={k} />
        {t.got?.rank ? (
          <span className="text-muted">
            {' '}
            ({who}’s #{t.got.rank})
          </span>
        ) : null}{' '}
        rather than <ProgramChip side={t.better} slot={k} />
        {t.better?.rank ? <span className="text-muted"> (#{t.better.rank})</span> : null}.
      </p>
      <p className="mt-0.5 text-xs text-muted">
        {t.instead && t.reason === 'closer' ? (
          mi(t.distanceMi) && mi(t.instead.distanceMi) ? (
            <>
              {mi(t.distanceMi)} apart instead of {mi(t.instead.distanceMi)}
              {t.instead.rank ? ` (that pair is #${t.instead.rank})` : ' (that pair isn’t on your list)'}.
            </>
          ) : (
            <>
              {t.bandLabel} instead of {t.instead.bandLabel.toLowerCase()}.
            </>
          )
        ) : t.instead ? (
          <>
            Not closer: your answers and rules put this pair first
            {t.instead.rank ? ` (the other is #${t.instead.rank})` : ''}.
          </>
        ) : (
          <>
            {t.better?.short ?? 'That program'} first comes at #{t.betterRank}
            {t.betterOther ? (
              <>
                , with {names[o]} at <ProgramChip side={t.betterOther} slot={o} />
              </>
            ) : null}
            .
          </>
        )}
      </p>
    </li>
  );
}
