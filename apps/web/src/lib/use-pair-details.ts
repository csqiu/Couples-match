'use client';
import { useCallback, useSyncExternalStore } from 'react';

const KEY = 'pairwise-pair-details';
const EVENT = 'pairwise-pair-details';

function read(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    // Private browsing or storage switched off: the setting just doesn't stick.
    return false;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

/**
 * "Show maps and full names" on the compact pair cards, remembered on this device.
 * Off on the server and while the page hydrates (docs/phone-compare-conflicts-spec.md, part 2).
 */
export function usePairDetails(): [boolean, (show: boolean) => void] {
  const show = useSyncExternalStore(subscribe, read, () => false);
  const set = useCallback((next: boolean) => {
    try {
      if (next) localStorage.setItem(KEY, '1');
      else localStorage.removeItem(KEY);
    } catch {
      // Nothing to do: see read().
    }
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [show, set];
}
