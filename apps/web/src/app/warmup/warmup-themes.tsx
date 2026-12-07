'use client';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { LookPreview, LookSwatch } from '@/components/look-preview';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/cn';
import { DEFAULT_LOOK, fontOf, lookId, lookName, paletteOf, type FontId, type Look, type PaletteId } from '@/lib/looks';

// ---------------------------------------------------------------------------
// Your themes (the final list)

export function Themes({
  order,
  fonts,
  palettes,
  current,
  signedIn,
  onUse,
  onRestart,
  onMore,
  canAskMore,
}: {
  order: Look[];
  fonts: FontId[];
  palettes: PaletteId[];
  current: Look;
  signedIn: boolean;
  onUse: (look: Look) => void;
  onRestart: () => void;
  onMore: () => void;
  canAskMore: boolean;
}) {
  const currentId = lookId(current);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow text-muted">Warm-up · done</p>
          <h1 className="page-title mt-2">Your themes, in order</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            All 16 font and color combinations, ranked from your answers. Use any of them, any time. Find this list
            again in Account › Appearance.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canAskMore ? (
            <Button variant="secondary" size="sm" onClick={onMore}>
              Answer More
            </Button>
          ) : null}
          <Button variant="ghost" size="sm" onClick={onRestart}>
            Start Over
          </Button>
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section aria-label="Your themes" className="glass p-2 sm:p-3">
          <div className="mb-2 grid grid-cols-[2rem_4rem_minmax(0,1fr)_auto] gap-x-3 px-2 font-mono text-[11px] tracking-[0.08em] text-muted uppercase sm:grid-cols-[2.25rem_4rem_minmax(0,1fr)_minmax(0,1fr)_7.5rem]">
            <span className="text-right">#</span>
            <span />
            <span>Font</span>
            <span className="hidden sm:block">Colors</span>
            <span />
          </div>
          <ol className="flex flex-col gap-1.5">
            {order.map((look, i) => {
              const inUse = lookId(look) === currentId;
              return (
                <li
                  key={lookId(look)}
                  className={cn(
                    'grid grid-cols-[2rem_4rem_minmax(0,1fr)_auto] items-center gap-x-3 rounded-[16px] border border-glass-border bg-glass-row px-2 py-2 sm:grid-cols-[2.25rem_4rem_minmax(0,1fr)_minmax(0,1fr)_7.5rem]',
                    inUse && 'border-action bg-surface ring-2 ring-action/20',
                  )}
                >
                  <span className="text-right font-mono text-[15px] font-semibold tabular-nums text-plum-deep">
                    {i + 1}
                  </span>
                  <LookSwatch font={look.font} palette={look.palette} />
                  <span className="min-w-0 text-sm">
                    <span className="font-semibold">{fontOf(look.font).name}</span>{' '}
                    <span className="font-mono text-xs text-muted">#{fonts.indexOf(look.font) + 1}</span>
                    <span className="block sm:hidden">
                      <span className="font-semibold">{paletteOf(look.palette).name}</span>{' '}
                      <span className="font-mono text-xs text-muted">#{palettes.indexOf(look.palette) + 1}</span>
                    </span>
                  </span>
                  <span className="hidden min-w-0 text-sm sm:block">
                    <span className="font-semibold">{paletteOf(look.palette).name}</span>{' '}
                    <span className="font-mono text-xs text-muted">#{palettes.indexOf(look.palette) + 1}</span>
                  </span>
                  <span className="flex justify-end">
                    {inUse ? (
                      <span className="rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent">
                        In use
                      </span>
                    ) : (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => onUse(look)}
                        aria-label={`Use ${lookName(look)}`}
                      >
                        Use This
                      </Button>
                    )}
                  </span>
                </li>
              );
            })}
          </ol>
        </section>
        <aside className="flex flex-col gap-4">
          <Card tone="strong" className="flex flex-col gap-3">
            <p className="eyebrow text-muted">In use now</p>
            <LookPreview look={current} />
            <p className="text-[13.5px] text-muted">
              {lookName(current)}. Saved on this device, so the landing page and the app open in it next time. Light and
              dark mode still follow your setting.
            </p>
            {currentId !== lookId(DEFAULT_LOOK) ? (
              <Button variant="ghost" size="sm" className="self-start" onClick={() => onUse(DEFAULT_LOOK)}>
                Go Back to the Default Look
              </Button>
            ) : null}
          </Card>
          <Card className="flex flex-col gap-3">
            <h2 className="small-title">Now do it for real</h2>
            <p className="text-[13.5px] text-muted">
              You just ranked, compared and got an ordered list. Pairwise does the same with your programs and your
              partner’s.
            </p>
            <Link href={signedIn ? '/app' : '/login'} className={buttonVariants({ className: 'self-start' })}>
              {signedIn ? 'Back to Your Lists' : 'Start Your Match List'} <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </Card>
        </aside>
      </div>
    </div>
  );
}
