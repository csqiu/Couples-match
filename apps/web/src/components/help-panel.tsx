'use client';
import { CircleHelp, ExternalLink, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { helpFor, type HelpSection } from '@/lib/help';

/** "Help" in the header: a side panel with the How to Use section for the current page. */
export function HelpPanel({ pages }: { pages: Record<string, HelpSection[]> }) {
  const pathname = usePathname();
  const sections = helpFor(pathname, pages);
  const [open, setOpen] = useState(false);
  const [box, setBox] = useState<{ top: number; bottom: number } | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // A new page closes the panel.
  const [shownFor, setShownFor] = useState(pathname);
  if (pathname !== shownFor) {
    setShownFor(pathname);
    setOpen(false);
  }
  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  // Keep the panel clear of the header, the footer and any floating card (the coffee
  // card, a conflict notice): it starts below whatever sits on top and ends above whatever
  // sits at the bottom of the window right now, and follows them as the page scrolls.
  useLayoutEffect(() => {
    if (!open) return;
    const GAP = 12;
    const measure = () => {
      const h = window.innerHeight;
      const header = buttonRef.current?.closest('header')?.getBoundingClientRect();
      const top = Math.max(GAP, header ? header.bottom + 8 : GAP);
      let bottom = GAP;
      const footer = document.querySelector('footer.site-footer')?.getBoundingClientRect();
      if (footer && footer.top < h) bottom = Math.max(bottom, h - footer.top + GAP);
      document.querySelectorAll('[data-floating]').forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.height > 0 && r.top < h) bottom = Math.max(bottom, h - r.top + GAP);
      });
      // Never squeeze the panel below a readable height; past that it may overlap.
      bottom = Math.min(bottom, Math.max(GAP, h - top - 240));
      setBox((b) => (b && b.top === top && b.bottom === bottom ? b : { top, bottom }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    document.querySelectorAll('footer.site-footer, [data-floating]').forEach((el) => ro.observe(el));
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, [open]);

  if (!sections.length) return null;
  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="help-panel"
        title="Help for this page"
        className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-[14px] border border-transparent px-2.5 text-sm text-muted transition-colors duration-150 hover:border-glass-border hover:bg-glass hover:text-text"
      >
        <CircleHelp className="h-5 w-5" aria-hidden />
        <span className="sr-only sm:not-sr-only">Help</span>
      </button>
      {open
        ? createPortal(
            <>
              <div
                className="fixed inset-0 z-[60] bg-black/25 print:hidden"
                onClick={() => setOpen(false)}
                aria-hidden
              />
              <aside
                id="help-panel"
                role="dialog"
                aria-modal="false"
                aria-labelledby="help-panel-title"
                style={
                  box
                    ? { top: box.top, maxHeight: `calc(100dvh - ${box.top + box.bottom}px)` }
                    : { top: 12, maxHeight: 'calc(100dvh - 24px)' }
                }
                className="fixed right-3 z-[70] flex w-[min(420px,calc(100vw-1.5rem))] flex-col rounded-[24px] border border-border bg-surface shadow-glass print:hidden"
              >
                <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-2">
                  <div>
                    <p className="eyebrow text-muted">Help</p>
                    <h2 id="help-panel-title" className="card-title mt-1">
                      {sections.map((s) => s.title).join(' · ')}
                    </h2>
                  </div>
                  <button
                    ref={closeRef}
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      buttonRef.current?.focus();
                    }}
                    aria-label="Close help"
                    className="inline-flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-full text-muted hover:bg-glass hover:text-text"
                  >
                    <X className="h-4 w-4" aria-hidden />
                  </button>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4">
                  {sections.map((s, i) => (
                    <section key={s.href} className={i ? 'mt-6 border-t border-border pt-5' : ''}>
                      {sections.length > 1 ? (
                        <h3 className="mb-2 font-display text-[17px] font-semibold">{s.title}</h3>
                      ) : null}
                      <div className="guide guide-compact" dangerouslySetInnerHTML={{ __html: s.html }} />
                    </section>
                  ))}
                </div>
                <div className="border-t border-border px-5 py-3">
                  <Link
                    href={sections[0].href}
                    target="_blank"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline"
                  >
                    Open How to Use Pairwise <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                  </Link>
                </div>
              </aside>
            </>,
            document.body,
          )
        : null}
    </>
  );
}
