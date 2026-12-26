'use client';
/**
 * The phone-size pair card (docs/phone-compare-conflicts-spec.md, part 2): two of them and
 * the answer buttons fit on one phone screen. With `onChoose` the whole card is the button.
 * `details` adds what the large card has: the map and the full program names.
 */
import { Map as MapIcon } from 'lucide-react';
import { Avatar } from '@/components/avatar';
import { MiniMap } from '@/components/mini-map';
import { PARTNER_TEXT } from '@/components/pair';
import { BandBadge } from '@/components/proximity';
import { cn } from '@/lib/cn';
import { pairChoiceLabel, type PairView } from '@/lib/pair-view';

type Slot = 0 | 1;

export function PairCompact({
  pair,
  names,
  hideTierOf = null,
  details = false,
  onChoose,
  chosen = false,
  disabled = false,
  className,
}: {
  pair: PairView;
  names: [string, string];
  /** Partner (0 = A, 1 = B) whose tiers are private to me, if any. */
  hideTierOf?: Slot | null;
  /** Show the map and the full program names too. */
  details?: boolean;
  /** Makes the whole card a button. */
  onChoose?: () => void;
  /** Filled, for the moment after it was picked. */
  chosen?: boolean;
  disabled?: boolean;
  className?: string;
}) {
  const points = pair.sides.flatMap((s) => (s && s.lat != null && s.lon != null ? [{ lat: s.lat, lon: s.lon }] : []));
  return (
    <div
      className={cn(
        'glass glass-strong relative flex flex-col overflow-hidden transition-colors duration-150 motion-reduce:transition-none',
        chosen && 'bg-action-soft ring-2 ring-action',
        disabled && !chosen && 'opacity-60',
        className,
      )}
    >
      {details ? (
        <MiniMap
          points={points}
          className="h-32 w-full bg-surface-2"
          label={`Map: ${pair.sides.map((s) => s?.place ?? 'No Match').join(' and ')}`}
        />
      ) : null}
      <div className="flex flex-col gap-1.5 px-3.5 py-3">
        {pair.sides.map((side, k) => (
          <div key={k} className="flex flex-col gap-1.5">
            {k === 1 ? (
              <div className="flex items-center gap-2 pl-[10px]">
                <span className="h-4 border-l-2 border-dashed border-border" aria-hidden />
                <BandBadge band={pair.band} bandLabel={pair.bandLabel} distanceMi={pair.distanceMi} />
              </div>
            ) : null}
            <div className="flex items-start gap-2.5">
              <Avatar name={names[k]} slot={k === 0 ? 1 : 2} size="sm" className="mt-0.5" />
              <div className="min-w-0 flex-1">
                {side ? (
                  <p className="font-display text-[17px] leading-tight font-semibold">{side.short}</p>
                ) : (
                  <p className="font-display text-[17px] leading-tight font-semibold text-warn">No Match</p>
                )}
                {details && side && side.short !== side.name ? (
                  <p className="text-xs leading-snug text-muted">{side.name}</p>
                ) : null}
                <p className="text-xs leading-snug text-muted">
                  {names[k]}
                  {side?.place ? ` · ${side.place}` : null}
                </p>
              </div>
              {side?.rank ? (
                <p className={cn('eyebrow shrink-0 pt-1', PARTNER_TEXT[k])}>
                  #{side.rank}
                  {side.tier && hideTierOf !== k ? ` · ${side.tier}` : null}
                </p>
              ) : null}
            </div>
          </div>
        ))}
      </div>
      {onChoose ? (
        <button
          type="button"
          onClick={onChoose}
          disabled={disabled}
          aria-pressed={chosen}
          aria-label={pairChoiceLabel(pair)}
          className="absolute inset-0 z-10 rounded-[inherit] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-action"
        />
      ) : null}
    </div>
  );
}

<<<<<<< HEAD
/** The "or" line between two compact cards. */
export function PairOr() {
  return (
    <div className="flex items-center gap-3 px-2" aria-hidden>
      <span className="h-px flex-1 bg-border" />
      <span className="font-display text-sm font-semibold text-muted">or</span>
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}

=======
>>>>>>> origin/main
/** The "Show maps and full names" switch for the compact cards (one for both cards). */
export function PairDetailsToggle({
  show,
  onChange,
  className,
}: {
  show: boolean;
  onChange: (show: boolean) => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={show}
      onClick={() => onChange(!show)}
      className={cn(
        'inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-[13.5px] font-semibold text-muted underline-offset-2 hover:text-text hover:underline',
        className,
      )}
    >
      <MapIcon className="h-4 w-4" aria-hidden />
      {show ? 'Hide Maps and Full Names' : 'Show Maps and Full Names'}
    </button>
  );
}
