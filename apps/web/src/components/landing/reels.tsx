'use client';

import { Play } from 'lucide-react';
import Image from 'next/image';
import { useState } from 'react';
import howCover from './reel-covers/how-pairwise-works.jpg';
import creatorsCover from './reel-covers/meet-the-creators.jpg';

/**
 * Our Instagram reels, by the code in their address (instagram.com/reel/<code>/). The covers
 * are copies kept in the app: Instagram's own image addresses expire, and the CSP allows no
 * outside images.
 */
const REELS = [
  { code: 'Dgvdr9mM42n', title: 'How Pairwise Works', cover: howCover },
  { code: 'DhF1KHJsbzL', title: 'Meet the Creators', cover: creatorsCover },
] as const;

/**
 * Our reels in a row that scrolls sideways, each a card with a play button. Instagram's player is only fetched when the
 * visitor presses play, so nothing from Instagram loads (and it sets no cookies) for people
 * who just read the page. The landing page's CSP allows Instagram frames for this (#175).
 */
export function Reels() {
  const [playing, setPlaying] = useState<ReadonlySet<string>>(new Set());
  return (
    <ul className="mx-auto flex w-fit max-w-full snap-x snap-mandatory gap-5 overflow-x-auto pb-3 sm:gap-8">
      {REELS.map(({ code, title, cover }) => (
        <li key={code} className="flex w-[min(340px,78vw)] shrink-0 snap-center flex-col gap-3">
          <div className="relative bg-[#20241e] h-[640px] overflow-hidden rounded-3xl border border-border">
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
                aria-label={`Play “${title}” (loads from Instagram)`}
                className="group absolute inset-0 flex w-full items-center justify-center"
                data-testid={`reel-play-${code}`}
              >
                <Image src={cover} alt="" fill sizes="340px" placeholder="blur" className="object-cover" />
                {/* At the bottom, clear of the words on the covers. */}
                <span className="absolute bottom-4 inline-flex items-center gap-2 rounded-full bg-black/75 px-4 py-2 text-sm font-medium text-white ring-1 ring-white/40 transition-transform group-hover:scale-105 group-focus-visible:scale-105">
                  <Play className="h-4 w-4 fill-current" aria-hidden />
                  Play from Instagram
                </span>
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
