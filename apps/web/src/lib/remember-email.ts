/**
 * The last address someone asked for a sign-in email with, kept on this device only, so a
 * returning person just presses the button (DECISIONS #151). Browser storage can be
 * missing or blocked (private windows, strict settings), so every access is guarded and a
 * failure simply means nothing is remembered.
 */
const KEY = 'pairwise:sign-in-email';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

const defaultStore = (): Store | null => {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
};

export function rememberedEmail(store: Store | null = defaultStore()): string | null {
  try {
    const value = store?.getItem(KEY) ?? null;
    return value && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value) ? value : null;
  } catch {
    return null;
  }
}

export function rememberEmail(email: string, store: Store | null = defaultStore()): void {
  try {
    store?.setItem(KEY, email);
  } catch {
    // Not remembered; sign-in works the same.
  }
}
