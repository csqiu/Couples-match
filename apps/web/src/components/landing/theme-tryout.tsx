'use client';

import { useEffect, useState } from 'react';
import { useSavedLook } from '@/lib/use-saved-look';
import { LookSwatch } from '@/components/look-preview';
import { cn } from '@/lib/cn';
import { FONTS, PALETTES, lookName, savedLook, type Look } from '@/lib/looks';

const same = (a: Look, b: Look) => a.font === b.font && a.palette === b.palette;

/** Show a look on this page without saving it. */
function preview(look: Look) {
  const root = document.documentElement;
  root.dataset.font = look.font;
  root.dataset.palette = look.palette;
}

/**
 * The 16 looks. Tap one and the whole page takes it on (not saved); leaving the page or
 * "Back to your look" puts the saved one back. Each tile keeps its own fonts and colors.
 */
export function ThemeTryout() {
  const saved = useSavedLook();
  // The look being tried on this page; until one is picked, the saved one.
  const [tried, setTried] = useState<Look | null>(null);
  const shown = tried ?? saved;

  useEffect(() => () => preview(savedLook()), []);

  const show = (look: Look) => {
    preview(look);
    setTried(look);
  };

  return (
    <div>
      <div
        role="group"
        aria-label="Try a look on this page"
        className="grid grid-cols-[2.5rem_repeat(4,minmax(0,1fr))] items-center gap-2 sm:grid-cols-[2.75rem_repeat(4,minmax(0,1fr))]"
      >
        <span />
        {PALETTES.map((p) => (
          <span
            key={p.id}
            data-palette={p.id}
            className="flex h-2.5 w-full self-end overflow-hidden rounded-[5px]"
            aria-hidden
          >
            <i className="flex-1 bg-partner-1" />
            <i className="flex-1 bg-partner-2" />
          </span>
        ))}
        {FONTS.map((f) => (
          <FontRow key={f.id} font={f.id} shown={shown} onPick={show} />
        ))}
      </div>
      <p className="mt-4 flex min-h-6 flex-wrap items-center gap-x-2 text-[13px] text-muted" aria-live="polite">
        {same(shown, saved) ? (
          'Tap a tile to try it on this page.'
        ) : (
          <>
            <span>Trying {lookName(shown)}</span>
            <span aria-hidden>·</span>
            <button type="button" className="text-text underline underline-offset-2" onClick={() => show(saved)}>
              Back to Your Look
            </button>
          </>
        )}
      </p>
    </div>
  );
}

function FontRow({ font, shown, onPick }: { font: Look['font']; shown: Look; onPick: (l: Look) => void }) {
  return (
    <>
      {/* data-font on a wrapper: on the same element, the [data-font] rule would override font-display with the body face. */}
      <span data-font={font} aria-hidden>
        {/* Unbounded is very wide, so its label is set smaller to look the same size. */}
        <span
          className={cn('font-display leading-none font-semibold', font === 'wide' ? 'text-[17px]' : 'text-[20px]')}
        >
          Aa
        </span>
      </span>
      {PALETTES.map((p) => {
        const look = { font, palette: p.id };
        const on = same(look, shown);
        return (
          <button
            key={p.id}
            type="button"
            data-palette={p.id}
            aria-pressed={on}
            aria-label={`Try ${lookName(look)}`}
            onClick={() => onPick(look)}
            className={cn(
              'rounded-[12px] p-[3px] transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]',
              on && 'ring-2 ring-action',
            )}
          >
            <LookSwatch font={font} palette={p.id} className="h-11 w-full" />
          </button>
        );
      })}
    </>
  );
}
