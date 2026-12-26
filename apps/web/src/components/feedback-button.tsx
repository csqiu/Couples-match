'use client';
import { Bug, Check, Lightbulb, MessageSquare, MessageSquarePlus, X } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import { sendFeedback, type FeedbackInput } from '@/app/feedback-actions';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { browserClient } from '@/lib/supabase/client';
import { useFooterLift } from '@/lib/use-footer-lift';

const KINDS: Array<{ id: FeedbackInput['kind']; label: string; icon: typeof Bug; prompt: string }> = [
  {
    id: 'bug',
    label: 'Bug',
    icon: Bug,
    prompt: 'What happened, and what did you expect? Steps to repeat it help a lot.',
  },
  { id: 'idea', label: 'Idea', icon: Lightbulb, prompt: 'What would make this better?' },
  { id: 'other', label: 'Other', icon: MessageSquare, prompt: 'Anything you’d like us to know.' },
];

// The last few errors on the page, sent with a report so a bug can be found without asking.
const recentErrors: string[] = [];
function remember(msg: string) {
  recentErrors.push(`${new Date().toISOString().slice(11, 19)} ${msg}`.slice(0, 300));
  if (recentErrors.length > 5) recentErrors.shift();
}

/** The page, without anything secret in it: invite tokens and sign-in codes are blanked. */
function pageNow(): string {
  const path = window.location.pathname.replace(/^\/invite\/[^/]+/, '/invite/…');
  const q = new URLSearchParams(window.location.search);
  for (const k of ['code', 'token_hash', 'token']) if (q.has(k)) q.set(k, '…');
  const qs = q.toString();
  return qs ? `${path}?${qs}` : path;
}

/** Pages where a phone taps pairs to answer: the floating button would sit on a card (DECISIONS #182). */
const TAP_PAGES = ['/app/compare', '/app/conflicts'];
const OPEN_EVENT = 'pairwise-feedback';

/** "Feedback" as a link in the footer: opens the same panel. The way in where the floating button is hidden. */
export function FeedbackLink({ className }: { className?: string }) {
  return (
    <button
      type="button"
      className={className}
      onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}
      data-testid="footer-feedback"
    >
      Feedback
    </button>
  );
}

/**
 * The "Feedback" button at the bottom left of every page (testing phase): a small panel
 * to report a bug or send an idea, with the page and some context attached.
 */
export function FeedbackButton() {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<FeedbackInput['kind']>('bug');
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState('');
  const [signedIn, setSignedIn] = useState(true);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const lift = useFooterLift();
  const pathname = usePathname();
  const id = useId();

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);

  useEffect(() => {
    const onError = (e: ErrorEvent) => remember(e.message || 'Error');
    const onRejection = (e: PromiseRejectionEvent) =>
      remember(`Unhandled: ${e.reason instanceof Error ? e.reason.message : String(e.reason)}`);
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    // Signed out: offer an email field so we can reply.
    browserClient()
      .auth.getSession()
      .then(({ data }) => setSignedIn(!!data.session))
      .catch(() => setSignedIn(false));
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    const down = (e: PointerEvent) => root.current && !root.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener('keydown', key);
    document.addEventListener('pointerdown', down);
    return () => {
      document.removeEventListener('keydown', key);
      document.removeEventListener('pointerdown', down);
    };
  }, [open]);

  // The print page has nothing to report on paper.
  if (pathname?.startsWith('/print')) return null;

  async function send() {
    setSending(true);
    setError(null);
    const html = document.documentElement;
    const res = await sendFeedback({
      kind,
      message,
      page: pageNow(),
      email: signedIn ? undefined : email,
      context: {
        browser: navigator.userAgent,
        viewport: `${window.innerWidth}×${window.innerHeight}`,
        dark: html.classList.contains('dark'),
        look: html.dataset.look ?? '',
        language: navigator.language,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        errors: [...recentErrors],
      },
    });
    setSending(false);
    if (res.error) return setError(res.error);
    setSent(true);
    setMessage('');
  }

  const k = KINDS.find((x) => x.id === kind)!;
  return (
    <div
      ref={root}
      data-floating
      style={{ marginBottom: lift }}
      className="fixed bottom-4 left-4 z-40 print:hidden sm:bottom-6 sm:left-6"
    >
      {open ? (
        <div
          role="dialog"
          aria-labelledby={`${id}-title`}
          className="absolute bottom-full left-0 mb-2 flex w-[min(360px,calc(100vw-2rem))] flex-col gap-3 rounded-[20px] border border-border bg-surface p-4 shadow-glass"
          data-testid="feedback-panel"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p id={`${id}-title`} className="small-title">
                Send Feedback
              </p>
              <p className="text-xs text-muted">We’re testing. Bugs, ideas, anything: it all helps.</p>
            </div>
            <button
              onClick={() => setOpen(false)}
              className="flex min-h-8 min-w-8 items-center justify-center rounded-[10px] text-muted hover:bg-surface-2"
              aria-label="Close feedback"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
          {sent ? (
            <div className="flex flex-col items-start gap-3" role="status">
              <p className="flex items-center gap-2 text-sm font-medium text-accent">
                <Check className="h-4 w-4" aria-hidden /> Thanks, it’s on its way.
              </p>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" onClick={() => setSent(false)}>
                  Send Another
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setSent(false);
                    setOpen(false);
                  }}
                >
                  Close
                </Button>
              </div>
            </div>
          ) : (
            <form
              className="flex flex-col gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                void send();
              }}
            >
              <div
                className="flex gap-1 rounded-[14px] bg-surface-2 p-1"
                role="radiogroup"
                aria-label="Kind of feedback"
              >
                {KINDS.map((x) => (
                  <button
                    key={x.id}
                    type="button"
                    role="radio"
                    aria-checked={kind === x.id}
                    onClick={() => setKind(x.id)}
                    className={cn(
                      'flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-[10px] text-sm font-medium',
                      kind === x.id ? 'bg-surface shadow-glass' : 'text-muted hover:text-text',
                    )}
                  >
                    <x.icon className="h-4 w-4" aria-hidden /> {x.label}
                  </button>
                ))}
              </div>
              <label className="flex flex-col gap-1 text-xs text-muted">
                {k.prompt}
                <textarea
                  autoFocus
                  required
                  rows={5}
                  maxLength={5000}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="min-h-28 w-full resize-y rounded-[14px] border border-border bg-glass-strong px-3 py-2 text-sm text-text"
                  data-testid="feedback-message"
                />
              </label>
              {signedIn ? null : (
                <label className="flex flex-col gap-1 text-xs text-muted">
                  Your email, if you’d like a reply (optional)
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="min-h-10 rounded-[14px] border border-border bg-glass-strong px-3 text-sm text-text"
                  />
                </label>
              )}
              <p className="text-[11px] leading-snug text-muted">
                Sent with this page’s address, your browser and window size, and any recent errors, to help us find the
                problem.
              </p>
              {error ? (
                <p className="text-xs text-danger" role="alert">
                  {error}
                </p>
              ) : null}
              <Button type="submit" disabled={sending || !message.trim()} className="self-end">
                {sending ? 'Sending…' : 'Send'}
              </Button>
            </form>
          )}
        </div>
      ) : null}
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className={cn(
          'glass flex min-h-10 items-center gap-2 rounded-full border border-glass-border bg-surface/90 px-3.5 text-sm font-medium shadow-glass hover:bg-surface',
          // On a phone these pages are answered by tapping: the footer's Feedback link opens the panel instead.
          !open && TAP_PAGES.some((t) => pathname.startsWith(t)) && 'max-sm:hidden',
        )}
        data-testid="feedback-button"
      >
        <MessageSquarePlus className="h-4 w-4" aria-hidden /> Feedback
      </button>
    </div>
  );
}
