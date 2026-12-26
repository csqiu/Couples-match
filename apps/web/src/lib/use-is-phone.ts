'use client';
import { useSyncExternalStore } from 'react';

/** Below Tailwind's `sm` breakpoint: the same line the `sm:` and `max-sm:` classes use. */
const QUERY = '(max-width: 639.98px)';

function subscribe(onChange: () => void) {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
}

/**
 * True on a phone-width window. False on the server and while the page hydrates, so use it
 * only where the phone layout is a different set of controls (one copy in the page, not two
 * with one hidden) and the content appears after loading anyway. For plain styling use
 * `sm:` classes. DECISIONS #181.
 */
export function useIsPhone(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
}
