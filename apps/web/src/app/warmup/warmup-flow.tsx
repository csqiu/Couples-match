'use client';
import { ArrowRight, Check } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { cn } from '@/lib/cn';
import {
  applyLook,
  fontOf,
  FONTS,
  isFontId,
  isPaletteId,
  lookId,
  lookName,
  paletteOf,
  PALETTES,
  parseLookId,
  readWarmupProgress,
  saveLookList,
  saveWarmupProgress,
  type FontId,
  type PaletteId,
} from '@/lib/looks';
import { useHydrated } from '@/lib/use-hydrated';
import { useSavedLook } from '@/lib/use-saved-look';
import { runWarmup, type WarmupAnswer } from '@/lib/warmup';
import { Compare } from './warmup-compare';
import { FontRow, PaletteRow, RankStep } from './warmup-rank';
import { Themes } from './warmup-themes';

const STEPS = [
  { id: 'intro', n: 'i', label: 'How it works' },
  { id: 'fonts', n: '1', label: 'Fonts' },
  { id: 'colors', n: '2', label: 'Colors' },
  { id: 'compare', n: '3', label: 'This or that' },
  { id: 'themes', n: '4', label: 'Your themes' },
] as const;
type Step = (typeof STEPS)[number]['id'];

interface Progress {
  step: Step;
  /** Furthest step reached (index into STEPS). */
  reached: number;
  fonts: FontId[];
  palettes: PaletteId[];
  answers: WarmupAnswer[];
}

const START: Progress = {
  step: 'intro',
  reached: 0,
  fonts: FONTS.map((f) => f.id),
  palettes: PALETTES.map((p) => p.id),
  answers: [],
};

/** Where this device left off, if it's from the current set of fonts and colors. */
function savedProgress(): Progress {
  const saved = readWarmupProgress<Progress>();
  const valid =
    saved &&
    STEPS.some((s) => s.id === saved.step) &&
    saved.fonts?.length === FONTS.length &&
    saved.palettes?.length === PALETTES.length &&
    // Progress from an older set of fonts or colors starts over.
    saved.fonts.every(isFontId) &&
    saved.palettes.every(isPaletteId) &&
    (saved.answers ?? []).every((a) => parseLookId(a.left) && parseLookId(a.right));
  return saved && valid ? { ...START, ...saved, answers: saved.answers ?? [] } : START;
}

export function WarmupFlow({ signedIn }: { signedIn: boolean }) {
  // Progress starts from what this device saved (read once hydrated, so the first render
  // matches the server's), and is ours from the first change on.
  const hydrated = useHydrated();
  const resumed = useMemo(() => (hydrated ? savedProgress() : START), [hydrated]);
  const [changed, setP] = useState<Progress | null>(null);
  const p = changed ?? resumed;
  const current = useSavedLook();
  const toast = useToast();

  const update = (next: Partial<Progress>) =>
    setP((prev) => {
      const merged = { ...(prev ?? resumed), ...next };
      const idx = STEPS.findIndex((s) => s.id === merged.step);
      merged.reached = Math.max(merged.reached, idx);
      saveWarmupProgress(merged);
      return merged;
    });
  const go = (step: Step) => {
    update({ step });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const result = useMemo(
    () => runWarmup({ fonts: p.fonts, palettes: p.palettes, answers: p.answers }),
    [p.fonts, p.palettes, p.answers],
  );

  function finish() {
    const order = result.order.map(lookId);
    saveLookList({ order, fonts: p.fonts, palettes: p.palettes, at: new Date().toISOString() });
    applyLook(result.order[0]);
    toast({ message: `Pairwise now uses your #1 theme: ${lookName(result.order[0])}.` });
    go('themes');
  }

  return (
    <div className="flex flex-col gap-5">
      <nav aria-label="Warm-up steps" className="glass max-w-full self-start overflow-x-auto rounded-full p-1.5">
        <ol className="flex min-w-max gap-1">
          {STEPS.map((s, i) => {
            const isCurrent = p.step === s.id;
            const isDone = i < p.reached && !isCurrent;
            const locked = i > p.reached;
            const inner = (
              <>
                <span
                  className={cn(
                    'flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-xs font-semibold',
                    isCurrent
                      ? 'bg-action text-action-fg'
                      : isDone
                        ? 'bg-accent-soft text-accent'
                        : 'bg-text/6 text-muted',
                  )}
                >
                  {isDone ? <Check className="h-3.5 w-3.5" aria-hidden /> : s.n}
                </span>
                <span className={cn('text-sm', isCurrent ? 'font-semibold text-text' : 'text-muted')}>{s.label}</span>
              </>
            );
            return (
              <li key={s.id}>
                {locked ? (
                  <span
                    className="flex min-h-10 items-center gap-2 rounded-full pr-3.5 pl-1.5 opacity-50"
                    aria-disabled
                  >
                    {inner}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => (s.id === 'themes' && p.step !== 'themes' ? finish() : go(s.id))}
                    aria-current={isCurrent ? 'step' : undefined}
                    className={cn(
                      'flex min-h-10 items-center gap-2 rounded-full pr-3.5 pl-1.5 transition-colors duration-150',
                      isCurrent ? 'bg-surface shadow-soft' : 'hover:bg-glass-strong',
                    )}
                  >
                    {inner}
                  </button>
                )}
              </li>
            );
          })}
        </ol>
      </nav>

      {p.step === 'intro' ? <Intro onStart={() => go('fonts')} /> : null}

      {p.step === 'fonts' ? (
        <RankStep
          eyebrow="Warm-up · step 1 of 4"
          title="Rank the fonts"
          lead="Put them in your true order, favorite on top. Drag the handle, or use the arrows. In the real thing you’ll do this with programs."
          aside="Fonts are shown in the colors you’re using now, so color doesn’t sway you."
          ids={p.fonts}
          onChange={(fonts) => update({ fonts: fonts as FontId[], answers: [] })}
          render={(id) => <FontRow id={id as FontId} />}
          label={(id) => fontOf(id as FontId).name}
          next={
            <Button onClick={() => go('colors')}>
              Next: Rank Colors <ArrowRight className="h-4 w-4" aria-hidden />
            </Button>
          }
        />
      ) : null}

      {p.step === 'colors' ? (
        <RankStep
          eyebrow="Warm-up · step 2 of 4"
          title="Rank the color schemes"
          lead="Same again: favorite on top. Each one is shown in the same font so the font doesn’t sway you."
          aside="Every scheme keeps buttons in a neutral ink and gives each partner their own color, so you two are always easy to tell apart."
          ids={p.palettes}
          onChange={(palettes) => update({ palettes: palettes as PaletteId[], answers: [] })}
          render={(id) => <PaletteRow id={id as PaletteId} font={current.font} />}
          label={(id) => paletteOf(id as PaletteId).name}
          next={
            <Button onClick={() => go('compare')}>
              Next: This or That <ArrowRight className="h-4 w-4" aria-hidden />
            </Button>
          }
        />
      ) : null}

      {p.step === 'compare' ? (
        <Compare
          fonts={p.fonts}
          palettes={p.palettes}
          answers={p.answers}
          result={result}
          onAnswer={(a) => update({ answers: [...p.answers, a] })}
          onUndo={() => update({ answers: p.answers.slice(0, -1) })}
          onFinish={finish}
        />
      ) : null}

      {p.step === 'themes' ? (
        <Themes
          order={result.order}
          fonts={p.fonts}
          palettes={p.palettes}
          current={current}
          signedIn={signedIn}
          onUse={(look) => {
            applyLook(look);
            toast({ message: `Pairwise now uses ${lookName(look)}.` });
          }}
          onRestart={() => {
            saveWarmupProgress(null);
            setP(START);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onMore={() => go('compare')}
          canAskMore={!!result.question}
        />
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Intro

function Intro({ onStart }: { onStart: () => void }) {
  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <div>
        <p className="eyebrow text-muted">Warm-up · about 2 minutes · no account needed</p>
        <h1 className="mt-3 font-display text-[34px] leading-[1.06] font-semibold tracking-[-0.025em] sm:text-[40px]">
          Pick your Pairwise theme the same way you’ll pick your programs.
        </h1>
        <p className="mt-3 max-w-2xl text-muted">
          Rank four fonts, rank four color schemes, then answer a few “this or that” questions. You get all 16
          combinations in order, and the top one becomes your Pairwise theme.
        </p>
      </div>
      <Button className="self-start" onClick={onStart}>
        Start: Rank the Fonts <ArrowRight className="h-4 w-4" aria-hidden />
      </Button>
    </div>
  );
}
