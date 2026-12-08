'use client';
import { ListFilter, MapPin, Minus, Plus, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { PairNames } from '@/components/pair';
import { BandBadge } from '@/components/proximity';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/field';
import {
  hasCriteria,
  matches,
  NO_CRITERIA,
  type BatchCriteria,
  type BatchItem,
  type BatchStatus,
} from '@/lib/batch-filter';
import { cn } from '@/lib/cn';
import type { ProgramOption } from '@/lib/final-list';
import { findPlace } from './actions';
import { ProgramPlate } from '../compare/program-plate';
import type { ProgramSide } from '@/lib/pair-view';

const STATUS: Record<BatchStatus, string> = {
  on: '',
  added: 'added by you',
  removed: 'removed by you',
  held: 'kept off after a restore',
  cut: 'past your list length',
};

const num = (v: string) => {
  const n = Number(v);
  return v.trim() !== '' && Number.isFinite(n) && n >= 0 ? n : null;
};

/**
 * Batch edit on the final list: filter pairs by program, distance apart, or nearness to a
 * place, see each one's rank, pick several, and take them off the list or put them back.
 */
export function BatchPanel({
  items,
  programs,
  names,
  hideTierOf = null,
  onRemove,
  onPutBack,
  onClose,
}: {
  /** Every pair where you both match: on the list (with its rank) and off it. */
  items: BatchItem[];
  programs: [ProgramOption[], ProgramOption[]];
  names: [string, string];
  /** The partner whose tiers are private to me, if any. */
  hideTierOf?: 0 | 1 | null;
  onRemove: (items: BatchItem[]) => Promise<void>;
  onPutBack: (items: BatchItem[]) => Promise<void>;
  onClose: () => void;
}) {
  const [criteria, setCriteria] = useState<BatchCriteria>(NO_CRITERIA);
  const [scope, setScope] = useState<'on' | 'off'>('on');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  // Inputs as typed; criteria hold the parsed values.
  const [more, setMore] = useState('');
  const [less, setLess] = useState('');
  const [placeText, setPlaceText] = useState('');
  const [radius, setRadius] = useState('25');
  const [which, setWhich] = useState<'either' | 'both'>('either');
  const [placeError, setPlaceError] = useState<string | null>(null);
  const [finding, setFinding] = useState(false);

  const matched = useMemo(() => items.filter((i) => matches(i, criteria)), [items, criteria]);
  const onList = matched.filter((i) => i.rank != null);
  const offList = matched.filter((i) => i.rank == null);
  const shown = scope === 'on' ? onList : offList;
  const chosen = shown.filter((i) => picked.has(i.pairId));
  const allChosen = shown.length > 0 && chosen.length === shown.length;

  const update = (c: Partial<BatchCriteria>) => {
    setCriteria((x) => ({ ...x, ...c }));
    setPicked(new Set());
  };
  const toggle = (id: string) =>
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  // Each partner's rank list, in the shape the program picker shows (as in a specific comparison).
  const plates = useMemo(
    () =>
      programs.map((list) =>
        list.map((p): ProgramSide => ({
          id: p.id,
          name: p.name,
          short: p.short,
          place: p.place,
          lat: null,
          lon: null,
          tier: p.tier,
          rank: p.rank,
          code: '',
        })),
      ) as [ProgramSide[], ProgramSide[]],
    [programs],
  );
  const shortOf = (k: 0 | 1, id: string) => programs[k].find((p) => p.id === id)?.short ?? id;

  async function locate() {
    setPlaceError(null);
    const r = num(radius);
    if (r == null || r <= 0) return setPlaceError('Enter a distance in miles.');
    setFinding(true);
    const res = await findPlace(placeText);
    setFinding(false);
    if (res.error || res.lat == null || res.lon == null) return setPlaceError(res.error ?? 'Couldn’t find that place.');
    update({ near: { place: { lat: res.lat, lon: res.lon, label: res.label ?? placeText }, radiusMi: r, which } });
  }

  async function act() {
    if (!chosen.length) return;
    setBusy(true);
    await (scope === 'on' ? onRemove(chosen) : onPutBack(chosen));
    setBusy(false);
    setPicked(new Set());
  }

  const label = 'text-xs font-medium text-muted';
  return (
    <Card tone="strong" className="flex flex-col gap-4 p-4 sm:p-5" data-testid="batch-panel">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="card-title flex items-center gap-2">
            <ListFilter className="h-4 w-4 text-muted" aria-hidden /> Filter and edit
          </h2>
          <p className="mt-0.5 max-w-2xl text-xs text-muted">
            Find pairs by program, distance apart or a place, then take several off the list at once, or put them back.
            Every filter you fill in must match. No Match rows aren’t included.
          </p>
        </div>
        <button
          onClick={onClose}
          className="flex min-h-9 min-w-9 items-center justify-center rounded-[10px] text-muted hover:bg-surface-2"
          aria-label="Close filter and edit"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Programs: one picker per partner, their own rank list */}
        <div className="flex flex-col gap-1.5">
          <span className={label}>Includes any of these programs</span>
          {([0, 1] as const).map((k) => (
            <div key={k} className="flex flex-col gap-1.5">
              <ProgramPlate
                name={names[k]}
                slot={k === 0 ? 1 : 2}
                programs={plates[k]}
                value={null}
                picked={criteria.programs[k]}
                noMatch={false}
                multi
                showTiers={hideTierOf !== k}
                placeholder={`Add ${names[k]}’s Programs`}
                onChange={(id) => {
                  const now = criteria.programs[k];
                  const next = now.includes(id) ? now.filter((x) => x !== id) : [...now, id];
                  update({
                    programs: (k === 0 ? [next, criteria.programs[1]] : [criteria.programs[0], next]) as [
                      string[],
                      string[],
                    ],
                  });
                }}
              />
              {criteria.programs[k].length ? (
                <ul className="flex flex-wrap gap-1.5" aria-label={`${names[k]}’s chosen programs`}>
                  {criteria.programs[k].map((id) => (
                    <li key={id}>
                      <button
                        className={cn(
                          'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold',
                          k === 0 ? 'bg-accent-soft text-accent' : 'bg-partner-2-soft text-plum-deep',
                        )}
                        onClick={() =>
                          update({
                            programs: (k === 0
                              ? [criteria.programs[0].filter((x) => x !== id), criteria.programs[1]]
                              : [criteria.programs[0], criteria.programs[1].filter((x) => x !== id)]) as [
                              string[],
                              string[],
                            ],
                          })
                        }
                        aria-label={`Remove ${shortOf(k, id)} from the filter`}
                      >
                        {shortOf(k, id)} <X className="h-3 w-3" aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ))}
        </div>

        {/* Distance apart */}
        <div className="flex flex-col gap-1.5">
          <span className={label}>Distance apart</span>
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 text-xs text-muted">
              More than (mi)
              <Input
                inputMode="numeric"
                placeholder="e.g. 100"
                value={more}
                onChange={(e) => {
                  setMore(e.target.value);
                  update({ moreThanMi: num(e.target.value) });
                }}
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-muted">
              Less than (mi)
              <Input
                inputMode="numeric"
                placeholder="e.g. 30"
                value={less}
                onChange={(e) => {
                  setLess(e.target.value);
                  update({ lessThanMi: num(e.target.value) });
                }}
              />
            </label>
          </div>
        </div>

        {/* Near a place */}
        <div className="flex flex-col gap-1.5">
          <span className={label}>Programs near a city or ZIP code</span>
          {criteria.near ? (
            <p className="flex flex-wrap items-center gap-2 text-sm">
              <MapPin className="h-4 w-4 text-muted" aria-hidden />
              {criteria.near.which === 'both' ? 'Both programs' : 'Either program'} within {criteria.near.radiusMi} mi
              of <strong>{criteria.near.place.label}</strong>
              <button
                className="text-xs font-medium text-accent hover:underline"
                onClick={() => update({ near: null })}
              >
                Clear
              </button>
            </p>
          ) : (
            <form
              className="flex flex-col gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void locate();
              }}
            >
              <Input
                aria-label="City, ST or ZIP code"
                placeholder="Boston, MA or 02115"
                value={placeText}
                onChange={(e) => setPlaceText(e.target.value)}
              />
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  aria-label="Within miles"
                  inputMode="numeric"
                  className="w-[4.5rem]"
                  value={radius}
                  onChange={(e) => setRadius(e.target.value)}
                />
                <span className="text-xs text-muted">mi from</span>
                <Select
                  aria-label="Which programs"
                  className="min-w-[10.5rem] flex-1"
                  value={which}
                  onChange={(e) => setWhich(e.target.value as 'either' | 'both')}
                >
                  <option value="either">either program</option>
                  <option value="both">both programs</option>
                </Select>
                <Button type="submit" variant="secondary" disabled={finding || !placeText.trim()}>
                  {finding ? 'Finding…' : 'Find'}
                </Button>
              </div>
              {placeError ? (
                <p className="text-xs text-danger" role="alert">
                  {placeError}
                </p>
              ) : null}
            </form>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
        <div className="flex gap-1 rounded-[14px] bg-surface-2 p-1" role="tablist" aria-label="Which pairs">
          {(['on', 'off'] as const).map((s) => (
            <button
              key={s}
              role="tab"
              aria-selected={scope === s}
              onClick={() => {
                setScope(s);
                setPicked(new Set());
              }}
              className={cn(
                'min-h-9 rounded-[10px] px-3 text-sm font-medium',
                scope === s ? 'bg-surface shadow-glass' : 'text-muted hover:text-text',
              )}
            >
              {s === 'on' ? `On the List (${onList.length})` : `Off the List (${offList.length})`}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {hasCriteria(criteria) ? (
            <button
              className="text-xs font-medium text-accent hover:underline"
              onClick={() => {
                setMore('');
                setLess('');
                update(NO_CRITERIA);
              }}
            >
              Clear Filters
            </button>
          ) : null}
          <Button
            size="sm"
            variant={scope === 'on' ? 'secondary' : 'primary'}
            disabled={!chosen.length || busy}
            onClick={() => void act()}
            data-testid="batch-action"
          >
            {scope === 'on' ? <Minus className="h-4 w-4" aria-hidden /> : <Plus className="h-4 w-4" aria-hidden />}
            {busy
              ? 'Saving…'
              : scope === 'on'
                ? `Remove ${chosen.length || ''} from the List`
                : `Put ${chosen.length || ''} Back on the List`}
          </Button>
        </div>
      </div>

      {shown.length ? (
        <div className="flex flex-col">
          <label className="flex min-h-10 items-center gap-3 px-2 text-xs font-medium text-muted">
            <input
              type="checkbox"
              className="h-4 w-4 accent-[var(--action)]"
              checked={allChosen}
              ref={(el) => {
                if (el) el.indeterminate = chosen.length > 0 && !allChosen;
              }}
              onChange={() => setPicked(allChosen ? new Set() : new Set(shown.map((i) => i.pairId)))}
            />
            Select all {shown.length}
          </label>
          {/* Column heads, as on the final list: each partner's name over their programs. */}
          <div
            className="grid grid-cols-[1.25rem_3.25rem_minmax(0,1fr)_auto] gap-x-3 px-2 pb-1.5 font-mono text-[11px] font-medium tracking-[0.08em] text-muted uppercase sm:grid-cols-[1.25rem_3.25rem_minmax(0,1fr)_9.5rem]"
            aria-hidden
          >
            <span />
            <span className="text-right">#</span>
            <span className="grid grid-cols-1 sm:grid-cols-2 sm:gap-3">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-partner-1" />
                {names[0]}
                <span className="sm:hidden"> / {names[1]}</span>
              </span>
              <span className="hidden items-center gap-1.5 sm:flex">
                <span className="h-2 w-2 rounded-full bg-partner-2" />
                {names[1]}
              </span>
            </span>
            <span className="text-right">Distance</span>
          </div>
          <ul className="flex max-h-[28rem] flex-col gap-1 overflow-y-auto pr-1" data-testid="batch-results">
            {shown.map((i) => (
              <li key={i.pairId}>
                <label
                  className={cn(
                    'glass-row grid cursor-pointer grid-cols-[1.25rem_3.25rem_minmax(0,1fr)_auto] items-center gap-x-3 px-2 py-1.5 sm:grid-cols-[1.25rem_3.25rem_minmax(0,1fr)_9.5rem]',
                    picked.has(i.pairId) && 'border-action bg-action-soft',
                  )}
                >
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-[var(--action)]"
                    checked={picked.has(i.pairId)}
                    onChange={() => toggle(i.pairId)}
                  />
                  <span className="text-right font-mono text-[14px] font-semibold tabular-nums text-plum-deep">
                    {i.rank != null ? `#${i.rank}` : '—'}
                  </span>
                  <span className="min-w-0">
                    <PairNames pair={i.pair} columns />
                    {STATUS[i.status] ? (
                      <span className="block text-[11.5px] text-muted">{STATUS[i.status]}</span>
                    ) : null}
                  </span>
                  <BandBadge
                    band={i.pair.band}
                    bandLabel={i.pair.bandLabel}
                    distanceMi={i.distanceMi}
                    compact
                    className="justify-self-end"
                  />
                </label>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="px-2 py-4 text-center text-sm text-muted">
          {scope === 'on' ? 'No pairs on the list match.' : 'No pairs off the list match.'}
        </p>
      )}
    </Card>
  );
}
