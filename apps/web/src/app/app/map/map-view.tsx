'use client';
import { EngineError } from '@/components/engine-error';
import type { CoupleData } from '@pairwise/db';
import { BAND_LABEL, type MatchType } from '@pairwise/engine';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { PairChip, PairNames } from '@/components/pair';
import { BAND_ICON, BandBadge } from '@/components/proximity';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Select } from '@/components/ui/field';
import { cn } from '@/lib/cn';
import { listMap, MAP_BANDS, type MapBand } from '@/lib/list-map';
import { useFinalList } from '@/lib/use-analysis';
import { BAND_LINE } from './pair-map';

const PairMap = dynamic(() => import('./pair-map').then((m) => m.PairMap), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse rounded-xl bg-surface-2" />,
});

const TOP_CHOICES = [10, 25, 50, 100, 300];

// listLength is passed in but not used yet: the map's own Top menu picks how many pairs to show.
export function MapView({
  data,
  names,
  matchType,
  listLength: _listLength,
}: {
  data: CoupleData;
  names: [string, string];
  matchType: MatchType;
  listLength: number;
}) {
  const opts = useMemo(() => ({ names, matchType }), [names, matchType]);
  const { result, error, retry } = useFinalList(data, opts);
  const [top, setTop] = useState(25);
  const [hidden, setHidden] = useState<Set<MapBand>>(new Set());
  const [selected, setSelected] = useState<number | null>(null);

  const rows = useMemo(() => result?.rows.slice(0, result.length) ?? [], [result]);
  const shown = Math.min(top, rows.length);
  const map = useMemo(() => listMap(rows, data.programs, shown), [rows, data.programs, shown]);
  const visible = useMemo(() => map.lines.filter((l) => !hidden.has(l.band)), [map, hidden]);
  const byRank = useMemo(() => new Map(rows.map((r) => [r.rank, r])), [rows]);

  if (!result)
    return error ? (
      <EngineError error={error} onRetry={retry} />
    ) : (
      <div className="h-96 glass animate-pulse" aria-label="Loading" />
    );
  if (!rows.length) {
    return (
      <div className="flex flex-col items-center gap-3 glass border-dashed p-10 text-center">
        <p className="font-medium">Nothing to map yet</p>
        <p className="max-w-md text-sm text-muted">
          The map shows your final list. It appears once you’ve both added and ranked programs.
        </p>
        <Link href="/app/programs" className={buttonVariants({ variant: 'secondary' })}>
          Choose Programs
        </Link>
      </div>
    );
  }

  const toggle = (b: MapBand) =>
    setHidden((h) => {
      const next = new Set(h);
      if (next.has(b)) next.delete(b);
      else next.add(b);
      return next;
    });
  const selectedRow = selected != null ? byRank.get(selected) : null;
  const skipped = map.notShown.noMatch + map.notShown.noLocation;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="page-title">Map of your list</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Each line joins the two programs in one pair. Filled dots are {names[0]}’s programs, rings are {names[1]}’s.
            Pick a pair to see it.
          </p>
        </div>
        <Link href="/app/list" className={buttonVariants({ variant: 'secondary' })}>
          Back to the List
        </Link>
      </div>

      <div className="flex min-w-0 flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm">
          Show the top
          <Select
            value={shown}
            onChange={(e) => setTop(Number(e.target.value))}
            className="w-28"
            aria-label="How many pairs to show"
          >
            {TOP_CHOICES.filter((n) => n < rows.length).map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
            <option value={rows.length}>all {rows.length}</option>
          </Select>
          pairs
        </label>
        <fieldset className="flex min-w-0 flex-wrap gap-2" aria-label="Show distance bands">
          {MAP_BANDS.map((b) => {
            const Icon = BAND_ICON[b];
            const on = !hidden.has(b);
            return (
              <button
                key={b}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(b)}
                className={cn(
                  'inline-flex min-h-9 items-center gap-1.5 border px-3 text-xs font-medium transition-opacity duration-150',
                  on
                    ? 'glass glass-strong rounded-full'
                    : 'glass rounded-full border-dashed text-muted line-through opacity-50',
                )}
              >
                <LineSwatch band={b} />
                <Icon className="h-3.5 w-3.5" aria-hidden />
                {BAND_LABEL[b]} ({map.counts[b]})
              </button>
            );
          })}
        </fieldset>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Card className="min-w-0 overflow-hidden p-0 sm:p-0">
          <PairMap
            lines={visible}
            selected={selected}
            onSelect={setSelected}
            className="h-[360px] w-full lg:h-[560px]"
            label={`Map of ${visible.length} pairs from your list`}
          />
          {selectedRow ? (
            <div
              className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-3 text-sm"
              aria-live="polite"
            >
              <span className="min-w-0">
                <strong className="font-mono text-plum-deep">#{selectedRow.rank}</strong>{' '}
                <PairChip pair={selectedRow.pair} names={names} />
              </span>
              <BandBadge
                band={selectedRow.band}
                bandLabel={selectedRow.bandLabel}
                distanceMi={selectedRow.distanceMi}
              />
            </div>
          ) : null}
          {skipped ? (
            <p className="border-t border-border px-4 py-2 text-xs text-muted">
              Not on the map:{' '}
              {map.notShown.noMatch
                ? `${map.notShown.noMatch} No Match pair${map.notShown.noMatch === 1 ? '' : 's'}`
                : ''}
              {map.notShown.noMatch > 0 && map.notShown.noLocation > 0 ? ', ' : ''}
              {map.notShown.noLocation
                ? `${map.notShown.noLocation} pair${map.notShown.noLocation === 1 ? '' : 's'} with a program we can’t place`
                : ''}
              .
            </p>
          ) : null}
        </Card>

        <Card className="min-w-0 p-0 sm:p-0">
          <h2 className="small-title border-b border-border px-4 py-3">
            Pairs on the map <span className="font-mono text-sm font-normal text-muted">({visible.length})</span>
          </h2>
          <ol className="max-h-[560px] divide-y divide-border overflow-y-auto" aria-label="Pairs on the map">
            {visible.map((l) => {
              const row = byRank.get(l.rank)!;
              return (
                <li key={l.pairId}>
                  <button
                    type="button"
                    onClick={() => setSelected(l.rank === selected ? null : l.rank)}
                    aria-pressed={l.rank === selected}
                    className={cn(
                      'flex w-full flex-col gap-1 px-4 py-2.5 text-left text-sm hover:bg-glass-strong',
                      l.rank === selected && 'bg-action-soft ring-2 ring-action/25 ring-inset',
                    )}
                  >
                    {/* The small pair, as on the final list: short names in partner colours, then the distance. */}
                    <span
                      className="flex min-w-0 items-center gap-2"
                      title={`${names[0]}: ${row.sides[0].name}; ${names[1]}: ${row.sides[1].name}`}
                    >
                      <span className="w-8 shrink-0 font-mono font-semibold tabular-nums text-plum-deep">
                        #{l.rank}
                      </span>
                      <PairNames pair={row.pair} className="flex-1" />
                      <BandBadge
                        band={row.band}
                        bandLabel={row.bandLabel}
                        distanceMi={row.distanceMi}
                        compact="always"
                      />
                    </span>
                  </button>
                </li>
              );
            })}
            {!visible.length ? (
              <li className="px-4 py-6 text-center text-sm text-muted">No pairs in the bands you picked.</li>
            ) : null}
          </ol>
        </Card>
      </div>
    </div>
  );
}

/** A tiny sample of the band's line (color and dash) for the legend. */
function LineSwatch({ band }: { band: MapBand }) {
  const s = BAND_LINE[band];
  return (
    <svg width="22" height="8" aria-hidden className="shrink-0">
      <line
        x1="2"
        y1="4"
        x2="20"
        y2="4"
        stroke={`var(--band-${band})`}
        strokeWidth={Math.min(s.width, 3.5)}
        strokeLinecap="round"
        strokeDasharray={s.dash ? s.dash.map((d) => d * Math.min(s.width, 3.5)).join(' ') : undefined}
      />
    </svg>
  );
}
