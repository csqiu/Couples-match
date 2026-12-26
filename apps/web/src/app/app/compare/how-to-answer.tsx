'use client';
import { ChevronDown, X } from 'lucide-react';
import { useEffect, useRef } from 'react';

/** The five points on how to think about a question. */
function Points({ className }: { className: string }) {
  return (
    <ul className={className}>
      <li>
        <strong>Imagine you were offered both.</strong> It’s Match Day and these two pairs are the only choices. Which
        one would you open the envelope hoping for?
      </li>
      <li>
        <strong>Ignore your chances.</strong> Don’t pick a pair because it feels safer. The Match only stops at a row
        you can both get, and moves down the list when you can’t. Putting the safer pair first can only cost you the one
        you wanted.
      </li>
      <li>
        <strong>Ignore the rest of your list.</strong> You match into exactly one row, so the other programs don’t
        change this choice. Pairwise tries to skip questions that can’t change where you match.
      </li>
      <li>
        <strong>Picture a normal week,</strong> not the program names: where you’d live, the commute, how often you’d
        see each other.
      </li>
      <li>
        <strong>Still stuck?</strong> Ask: if we matched into one, would we wish we had the other? If you’d be just as
        happy either way, choose Too Close to Call. Don’t guess, because every answer holds in your list. To talk it
        over first, flag it or come back to it later.
      </li>
    </ul>
  );
}

/**
 * How to think about a question. Open until the 5 calibration answers are in (#71), then
 * folded away; the open state is the browser's, so it doesn't reset between questions.
 */
export function HowToAnswer({ defaultOpen }: { defaultOpen: boolean }) {
  return (
    <details open={defaultOpen} className="group glass" data-testid="how-to-answer">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 py-2 font-medium sm:px-5">
        <ChevronDown className="h-4 w-4 text-muted transition-transform group-open:rotate-180" aria-hidden />
        How to answer these
      </summary>
      <Points className="flex list-disc flex-col gap-2 px-4 pb-4 pl-9 text-sm sm:px-5 sm:pl-10" />
    </details>
  );
}

/** The same points in a panel over the page, for phones (opened from the "?" by the title). */
export function HowToAnswerSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        // A tap on the dimmed area around the panel closes it.
        if (e.target === ref.current) onClose();
      }}
      aria-labelledby="how-to-answer-title"
      className="m-auto max-h-[calc(100dvh-1.5rem)] w-[min(420px,calc(100vw-1.5rem))] rounded-[24px] border border-border bg-surface p-0 text-text shadow-glass backdrop:bg-black/25"
      data-testid="how-to-answer-sheet"
    >
      <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-2">
        <div>
          <p className="eyebrow text-muted">Help</p>
          <h2 id="how-to-answer-title" className="card-title mt-1">
            How to answer these
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full text-muted hover:bg-glass hover:text-text"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>
      <Points className="flex list-disc flex-col gap-2.5 px-5 pb-5 pl-9 text-sm" />
    </dialog>
  );
}
