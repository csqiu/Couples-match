'use client';
import { ArrowRight, Check, Undo2 } from 'lucide-react';
import { LookPreview } from '@/components/look-preview';
import { Button } from '@/components/ui/button';
import { fontOf, lookId, lookName, paletteOf, type FontId, type Look, type PaletteId } from '@/lib/looks';
import { WARMUP_MAX_QUESTIONS, type runWarmup, type WarmupAnswer } from '@/lib/warmup';

// ---------------------------------------------------------------------------
// This or that

export function Compare({
  fonts,
  palettes,
  answers,
  result,
  onAnswer,
  onUndo,
  onFinish,
}: {
  fonts: FontId[];
  palettes: PaletteId[];
  answers: WarmupAnswer[];
  result: ReturnType<typeof runWarmup>;
  onAnswer: (a: WarmupAnswer) => void;
  onUndo: () => void;
  onFinish: () => void;
}) {
  const q = result.question;
  const pct = Math.round(result.confidence * 100);
  const answer = (winner: WarmupAnswer['winner']) =>
    q && onAnswer({ left: lookId(q.left), right: lookId(q.right), winner });
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow text-muted">Warm-up · step 3 of 4</p>
          <h1 className="page-title mt-2">Which would you rather look at every day?</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Your favorite font and your favorite colors don’t always look best together. Each answer teaches the engine
            how much the font matters against the colors, the way the real questions teach it how much distance matters.
          </p>
        </div>
        <Button variant="secondary" onClick={onFinish}>
          See Your Themes
        </Button>
      </div>

      <div className="glass p-4 sm:p-5">
        <div className="flex items-baseline justify-between text-sm">
          <span className="font-medium">Theme list confidence</span>
          <span className="font-mono tabular-nums text-muted">{pct}%</span>
        </div>
        <div
          className="mt-2 h-2.5 overflow-hidden rounded-full bg-text/8"
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Theme list confidence"
        >
          <div
            className="h-full rounded-full bg-[linear-gradient(90deg,var(--partner-1),var(--partner-2))] transition-[width] duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-muted">
          {result.answered} answer{result.answered === 1 ? '' : 's'} so far. The common-sense rule already settles{' '}
          {result.settledByRule} of the 15 neighbouring places.{q ? ` At most ${WARMUP_MAX_QUESTIONS} questions.` : ''}
        </p>
      </div>

      {q ? (
        <section aria-label="Question" className="flex flex-col gap-4">
          <div className="grid gap-4 md:grid-cols-[1fr_auto_1fr] md:items-stretch">
            <LookChoice look={q.left} fonts={fonts} palettes={palettes} onChoose={() => answer('left')} />
            <div className="flex items-center justify-center">
              <span className="glass glass-strong flex h-[52px] w-[52px] items-center justify-center rounded-full font-display text-base font-semibold text-muted">
                or
              </span>
            </div>
            <LookChoice look={q.right} fonts={fonts} palettes={palettes} onChoose={() => answer('right')} />
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {answers.length ? (
              <Button variant="ghost" onClick={onUndo}>
                <Undo2 className="h-4 w-4" aria-hidden /> Undo Last
              </Button>
            ) : null}
            <Button variant="secondary" onClick={() => answer('tie')}>
              Too Close to Call
            </Button>
          </div>
        </section>
      ) : (
        <div className="glass flex flex-col items-center gap-3 border-dashed p-10 text-center">
          <p className="card-title">That’s all it needs</p>
          <p className="max-w-md text-sm text-muted">
            Your answers and the common-sense rule settle the order of all 16 looks.
          </p>
          <div className="flex gap-2">
            {answers.length ? (
              <Button variant="ghost" onClick={onUndo}>
                <Undo2 className="h-4 w-4" aria-hidden /> Undo Last
              </Button>
            ) : null}
            <Button onClick={onFinish}>
              See Your Themes <ArrowRight className="h-4 w-4" aria-hidden />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function LookChoice({
  look,
  fonts,
  palettes,
  onChoose,
}: {
  look: Look;
  fonts: FontId[];
  palettes: PaletteId[];
  onChoose: () => void;
}) {
  return (
    <div className="glass glass-strong flex flex-col gap-3 p-4 sm:p-5">
      <p className="flex flex-wrap gap-1.5">
        <span className="rounded-full border border-border bg-surface px-2.5 py-1 font-mono text-[11.5px]">
          Font #{fonts.indexOf(look.font) + 1} · {fontOf(look.font).name}
        </span>
        <span className="rounded-full border border-border bg-surface px-2.5 py-1 font-mono text-[11.5px]">
          Colors #{palettes.indexOf(look.palette) + 1} · {paletteOf(look.palette).name}
        </span>
      </p>
      <LookPreview look={look} size="lg" className="flex-1" />
      <Button className="w-full" onClick={onChoose} aria-label={`Choose ${lookName(look)}`}>
        <Check className="h-4 w-4" aria-hidden /> Choose This Pair
      </Button>
    </div>
  );
}
