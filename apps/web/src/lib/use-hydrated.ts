'use client';
import { useSyncExternalStore } from 'react';

const never = () => () => {};

/**
 * False on the server and while the page hydrates, true after. Use it for anything only the
 * browser knows (the viewer's time zone, settings saved on this device), so the first render
 * matches the server's HTML. Unlike setting state in an effect, it costs no extra render, and a
 * component mounted later (after a client-side navigation) gets `true` straight away.
 */
export function useHydrated() {
  return useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
}

// One shared clock for every component that shows "5 minutes ago", ticking once a minute
// while any of them is on screen.
let now = 0;
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();

function subscribeClock(onTick: () => void) {
  listeners.add(onTick);
  if (!timer) {
    // The first viewer after a quiet spell: catch up (React re-reads the time after subscribing).
    now = Date.now();
    timer = setInterval(() => {
      now = Date.now();
      listeners.forEach((l) => l());
    }, 60_000);
  }
  return () => {
    listeners.delete(onTick);
    if (!listeners.size) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}

/** The current time, updated once a minute; null on the server and while the page hydrates. */
export function useNow(): number | null {
  return useSyncExternalStore(
    subscribeClock,
    () => now || (now = Date.now()),
    () => null,
  );
}
