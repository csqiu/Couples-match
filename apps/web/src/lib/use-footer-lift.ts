'use client';
import { useEffect, useState } from 'react';

/**
 * How far a card fixed to the bottom of the window must rise to stay clear of the
 * site footer: the height of the footer currently on screen (plus a small gap), or 0.
 * Apply it as `marginBottom`, which lifts a fixed element without touching its transform.
 */
export function useFooterLift(gap = 8): number {
  const [lift, setLift] = useState(0);
  useEffect(() => {
    const footer = document.querySelector('footer.site-footer');
    if (!footer) return;
    const measure = () => {
      const visible = window.innerHeight - footer.getBoundingClientRect().top;
      setLift(visible > 0 ? Math.round(visible + gap) : 0);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(footer);
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, [gap]);
  return lift;
}
