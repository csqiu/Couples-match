'use client';
import { useMemo, useSyncExternalStore } from 'react';
import { DEFAULT_LOOK, lookId, parseLookId, savedLook, type Look } from './looks';

function subscribe(onChange: () => void) {
  window.addEventListener('pairwise-look', onChange);
  return () => window.removeEventListener('pairwise-look', onChange);
}

/**
 * The look saved on this device, kept up to date when it changes (`applyLook`). The default
 * look on the server and while the page hydrates.
 */
export function useSavedLook(): Look {
  const id = useSyncExternalStore(
    subscribe,
    () => lookId(savedLook()),
    () => lookId(DEFAULT_LOOK),
  );
  return useMemo(() => parseLookId(id) ?? DEFAULT_LOOK, [id]);
}
