'use client';

import { useEffect, useState } from 'react';
import { cn } from '@/lib/cn';

/** Card widths for the two placeholder bars (each partner's program), in percent. */
const BARS: readonly (readonly [number, number])[] = [
  [62, 48],
  [40, 70],
  [70, 44],
  [52, 58],
  [46, 64],
  [66, 40],
  [56, 52],
  [44, 60],
];
const STEP = 52; // card height + gap, px
const PULL = 64; // how far a compared card slides out, px

type Phase = 'rest' | 'pull' | 'pick' | 'move' | 'settle';
const CAPTION: Record<Phase, string> = {
  rest: 'Your couples list',
  pull: 'Two pairs, this or that',
  pick: 'One is preferred',
  move: 'The list reorders to match',
  settle: 'The list reorders to match',
};
/** When each phase starts within a 3 s round, in ms. */
const TIMELINE: [Phase, number][] = [
  ['rest', 0],
  ['pull', 360],
  ['pick', 900],
  ['move', 1320],
  ['settle', 1800],
];
const ROUND_MS = 3000;

/** Two random positions 2 to 5 apart; the lower one (worse rank) is preferred and moves up. */
function pickPair(n: number): [number, number] {
  for (;;) {
    const a = Math.floor(Math.random() * n);
    const b = Math.floor(Math.random() * n);
    const [i, j] = a < b ? [a, b] : [b, a];
    if (j - i >= 2 && j - i <= 5) return [i, j];
  }
}

/**
 * The hero's symbolic animation: a long stack of pairs. Each round, two are half-pulled out,
 * one is preferred, and the list reshuffles to match. Rounds pick random pairs and carry on
 * from the last order. Decorative only (aria-hidden); with reduced motion it holds still.
 */
export function ShuffleStack({ className }: { className?: string }) {
  const n = BARS.length;
  const [order, setOrder] = useState<number[]>(() => BARS.map((_, k) => k));
  const [phase, setPhase] = useState<Phase>('rest');
  const [pair, setPair] = useState<[number, number] | null>(null); // card ids: [loser, winner]

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let timers: ReturnType<typeof setTimeout>[] = [];
    let current = BARS.map((_, k) => k);
    const round = () => {
      const [i, j] = pickPair(n);
      const loser = current[i];
      const winner = current[j];
      const next = current.slice();
      next.splice(j, 1);
      next.splice(i, 0, winner);
      timers = TIMELINE.map(([p, at]) =>
        setTimeout(() => {
          setPhase(p);
          if (p === 'rest') setPair(null);
          if (p === 'pull') setPair([loser, winner]);
          if (p === 'move') {
            current = next;
            setOrder(next);
          }
        }, at),
      );
      timers.push(setTimeout(round, ROUND_MS));
    };
    round();
    return () => timers.forEach(clearTimeout);
  }, [n]);

  return (
    <div className={cn('grid justify-items-center gap-3.5', className)} aria-hidden>
      <div className="grid grid-cols-[18px_250px] gap-2.5 sm:grid-cols-[22px_300px] sm:gap-3">
        <div className="grid auto-rows-[44px] gap-y-2 text-right font-mono text-[13px] leading-[44px] font-semibold text-muted">
          {BARS.map((_, k) => (
            <span key={k}>{k + 1}</span>
          ))}
        </div>
        <div className="lp-stack" style={{ height: n * STEP - 8 }}>
          {BARS.map(([a, b], id) => {
            const pos = order.indexOf(id);
            const isLoser = pair?.[0] === id;
            const isWinner = pair?.[1] === id;
            const pulled =
              (isLoser && (phase === 'pull' || phase === 'pick')) ||
              (isWinner && (phase === 'pull' || phase === 'pick' || phase === 'move'));
            const picked = isWinner && phase !== 'pull' && phase !== 'rest';
            return (
              <div
                key={id}
                className={cn(
                  'lp-card',
                  picked && 'pick',
                  isWinner && (phase === 'pick' || phase === 'move' || phase === 'settle') && 'badge',
                )}
                style={{
                  transform: `translate(${pulled ? PULL : 0}px, ${pos * STEP}px)`,
                  opacity: isLoser && phase === 'pick' ? 0.5 : 1,
                }}
              >
                <i className="d d1" />
                <i className="d d2" />
                <span className="bars">
                  <b style={{ width: `${a}%` }} />
                  <b style={{ width: `${b}%` }} />
                </span>
                <span className="pref">Preferred</span>
              </div>
            );
          })}
        </div>
      </div>
      <p className="eyebrow text-muted">{CAPTION[phase]}</p>
    </div>
  );
}
