import type { Band } from '@pairwise/engine';
import { BandBadge } from '@/components/proximity';
import { cn } from '@/lib/cn';

type Row = { maya: string; jordan: string; band: Band; label: string; at: [number, number, number]; part?: 1 | 2 };

/**
 * Every pair from Maya's 2 programs and Jordan's 3, in three orders: by individual preference,
 * after Maya's dependency (Part 1), and after Jordan's (Part 2). `at` is the row's position in each.
 */
const ROWS: Row[] = [
  { maya: 'UCSF', jordan: 'UCSF Benioff', band: 'together', label: 'Together', at: [0, 0, 0] },
  { maya: 'UCSF', jordan: 'CHOP', band: 'apart', label: 'Apart', at: [1, 2, 2] },
  { maya: 'UCSF', jordan: 'Boston Children’s', band: 'apart', label: 'Apart', at: [2, 3, 3] },
  { maya: 'Penn', jordan: 'UCSF Benioff', band: 'apart', label: 'Apart', at: [3, 4, 5] },
  { maya: 'Penn', jordan: 'CHOP', band: 'together', label: 'Together', at: [4, 1, 1], part: 1 },
  { maya: 'Penn', jordan: 'Boston Children’s', band: 'drivable', label: 'Drivable', at: [5, 5, 4], part: 2 },
];
const FINAL = [...ROWS].sort((a, b) => a.at[2] - b.at[2]);

function List({ who, dot, items }: { who: string; dot: string; items: string[] }) {
  return (
    <div className="rounded-[14px] border border-border bg-surface px-3 py-2.5">
      <h4 className="mb-1.5 flex items-center gap-[7px] text-[12.5px] font-semibold">
        <i className={cn('h-[9px] w-[9px] shrink-0 rounded-full', dot)} />
        {who}
      </h4>
      <ol className="grid gap-1 text-[13px]">
        {items.map((p, k) => (
          <li key={p} className="flex gap-2.5">
            <span className="w-3 text-right font-mono text-xs font-semibold text-muted">{k + 1}</span>
            {p}
          </li>
        ))}
      </ol>
    </div>
  );
}

function StepLabel({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2.5 font-mono text-[11.5px] leading-snug font-medium tracking-[0.06em] text-muted uppercase">
      <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-action text-[11px] leading-none tracking-normal text-action-fg">
        {n}
      </span>
      {children}
    </div>
  );
}

/** The couples panel's worked example: the individual lists, then all six pairs reordering. */
export function PairReorder() {
  return (
    <div className="rounded-[24px] border border-glass-border bg-glass-row p-4 sm:p-[18px]">
      <StepLabel n={1}>Individual rank lists</StepLabel>
      <div className="mt-2.5 grid grid-cols-2 gap-2.5">
        <List who="Maya, Internal Medicine" dot="bg-partner-1" items={['UCSF', 'Penn']} />
        <List who="Jordan, Pediatrics" dot="bg-partner-2" items={['UCSF Benioff', 'CHOP', 'Boston Children’s']} />
      </div>
      <div className="mt-[18px]">
        <StepLabel n={2}>
          <span className="lp-cap" aria-hidden>
            <span className="k0">
              Every pair (2 × 3 = 6), ranked by individual preference, identical to individual match
            </span>
            <span className="k1 lp-p1">Part 1 · Maya: at CHOP together beats UCSF apart</span>
            <span className="k2 lp-p2">
              Part 2 · Jordan: with Maya at Penn, CHOP, then Boston Children’s, then UCSF Benioff
            </span>
          </span>
          <span className="sr-only">The couples list after both parts</span>
        </StepLabel>
      </div>
      {/* Screen readers get the final list; the animation is decorative. */}
      <ol className="sr-only">
        {FINAL.map((r) => (
          <li key={r.maya + r.jordan}>{`${r.maya} + ${r.jordan}, ${r.label}`}</li>
        ))}
      </ol>
      <div className="relative mt-2.5" style={{ height: ROWS.length * 42 - 6 }} aria-hidden>
        {ROWS.map((r) => (
          <div
            key={r.maya + r.jordan}
            className={cn(
              'lp-xr grid grid-cols-[16px_minmax(0,1fr)_auto] items-center gap-[7px] rounded-xl border border-border bg-surface px-2 text-xs sm:grid-cols-[20px_minmax(0,1fr)_auto_auto] sm:gap-[9px] sm:px-2.5 sm:text-[13px]',
              r.part === 1 && 't1',
              r.part === 2 && 't2',
            )}
            style={{ '--q0': r.at[0], '--q1': r.at[1], '--q2': r.at[2] } as React.CSSProperties}
          >
            <span className="n text-right font-mono text-[12.5px] font-semibold text-muted">
              <i className="a">{r.at[0] + 1}</i>
              <i className="b">{r.at[1] + 1}</i>
              <i className="c">{r.at[2] + 1}</i>
            </span>
            <span className="truncate">
              <span className="font-semibold lp-p1">{r.maya}</span> +{' '}
              <span className="font-semibold lp-p2">{r.jordan}</span>
            </span>
            <span
              className={cn(
                'tag hidden font-mono text-[10.5px] font-semibold tracking-[0.04em] uppercase sm:inline',
                r.part === 1 ? 'lp-p1' : 'lp-p2',
              )}
            >
              {r.part === 1 ? 'Part 1 · Maya' : r.part === 2 ? 'Part 2 · Jordan' : ''}
            </span>
            <BandBadge band={r.band} bandLabel={r.label} distanceMi={null} className="px-2 py-1 text-[11px]" />
          </div>
        ))}
      </div>
    </div>
  );
}
