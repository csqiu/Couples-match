'use client';

import { Play } from 'lucide-react';
import { useState } from 'react';

/** Our Instagram reels, by the code in their address (instagram.com/reel/<code>/). */
const REELS = [
  { code: 'Dgvdr9mM42n', title: 'How Pairwise Works', blurb: 'The whole flow, start to finish.' },
  { code: 'DhF1KHJsbzL', title: 'Meet the Creators', blurb: 'Who built Pairwise, and why.' },
] as const;

/**
 * Two reels, each a card with a play button. Instagram's player is only fetched when the
 * visitor presses play, so nothing from Instagram loads (and it sets no cookies) for people
 * who just read the page. The landing page's CSP allows Instagram frames for this (#175).
 */
export function Reels() {
  const [playing, setPlaying] = useState<ReadonlySet<string>>(new Set());
  return (
    <ul className="grid justify-center gap-6 sm:grid-cols-[repeat(2,minmax(0,340px))] sm:gap-8">
      {REELS.map(({ code, title, blurb }) => (
        <li key={code} className="mx-auto flex w-full max-w-[340px] flex-col gap-3">
          <div className="lp-reel relative h-[640px] overflow-hidden rounded-3xl border border-border">
            {playing.has(code) ? (
              <iframe
                src={`https://www.instagram.com/reel/${code}/embed/`}
                title={`${title} (Instagram video)`}
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                referrerPolicy="strict-origin-when-cross-origin"
                className="absolute inset-0 h-full w-full border-0 bg-white"
                data-testid={`reel-frame-${code}`}
              />
            ) : (
              <button
                type="button"
                onClick={() => setPlaying((p) => new Set(p).add(code))}
                className="group absolute inset-0 flex w-full flex-col items-center justify-center gap-5 p-6 text-center text-[#f3f4ef]"
                data-testid={`reel-play-${code}`}
              >
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#f3f4ef] text-[#1c2420] transition-transform group-hover:scale-105 group-focus-visible:scale-105">
                  <Play className="ml-1 h-7 w-7 fill-current" aria-hidden />
                </span>
                <span className="font-display text-[26px] leading-[1.1] font-semibold tracking-[-0.02em] text-balance">
                  {title}
                </span>
                <span className="text-sm text-[#f3f4ef]/80">{blurb}</span>
                <span className="absolute inset-x-0 bottom-5 text-xs text-[#f3f4ef]/70">Plays from Instagram</span>
              </button>
            )}
          </div>
          <a
            href={`https://www.instagram.com/reel/${code}/`}
            target="_blank"
            rel="noopener noreferrer"
            className="self-center text-[13px] text-muted underline underline-offset-2 hover:text-text"
          >
            Watch “{title}” on Instagram
          </a>
        </li>
      ))}
    </ul>
  );
}
