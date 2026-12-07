'use client';
import { useHydrated } from '@/lib/use-hydrated';

/**
 * A date (and optionally time) in the viewer's own time zone. Formatting on the server would
 * use the server's zone (UTC on Vercel), so this fills in after hydration (bug log #26).
 */
export function LocalTime({ iso, time = false, className }: { iso: string; time?: boolean; className?: string }) {
  const text = useHydrated()
    ? new Date(iso).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        ...(time ? { hour: 'numeric', minute: '2-digit' } : {}),
      })
    : null;
  return (
    <time dateTime={iso} className={className}>
      {text ?? ' '}
    </time>
  );
}
