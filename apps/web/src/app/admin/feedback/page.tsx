import type { Metadata } from 'next';
import Link from 'next/link';
import { LocalTime } from '@/components/local-time';
import { requireAdmin } from '@/lib/admin';
import { cn } from '@/lib/cn';
import { createClient } from '@/lib/supabase/server';
import { FeedbackRowActions } from './row-actions';

export const metadata: Metadata = { title: 'Feedback' };

const STATUSES = ['new', 'seen', 'done', 'all'] as const;
type Filter = (typeof STATUSES)[number];
const KIND_STYLE: Record<string, string> = {
  bug: 'bg-danger-soft text-danger',
  idea: 'bg-accent-soft text-accent',
  other: 'bg-surface-2 text-muted',
};

/** Feedback and bug reports from the floating button (testing phase), newest first. */
export default async function AdminFeedbackPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; kind?: string }>;
}) {
  await requireAdmin();
  const { status: rawStatus, kind } = await searchParams;
  const status: Filter = STATUSES.includes(rawStatus as Filter) ? (rawStatus as Filter) : 'new';
  const supabase = await createClient();
  let q = supabase.from('feedback').select('*').order('created_at', { ascending: false }).limit(300);
  if (status !== 'all') q = q.eq('status', status);
  if (kind && ['bug', 'idea', 'other'].includes(kind)) q = q.eq('kind', kind);
  const [{ data: rows, error }, { data: counts }] = await Promise.all([q, supabase.from('feedback').select('status')]);
  if (error) throw new Error(error.message);
  const userIds = [...new Set((rows ?? []).flatMap((r) => (r.user_id ? [r.user_id] : [])))];
  const { data: people } = userIds.length
    ? await supabase.from('profiles').select('user_id, email, display_name').in('user_id', userIds)
    : { data: [] };
  const who = new Map(
    (people ?? []).map((p) => [p.user_id, p.display_name ? `${p.display_name} (${p.email})` : p.email]),
  );
  const count = (s: Filter) =>
    s === 'all' ? (counts ?? []).length : (counts ?? []).filter((c) => c.status === s).length;
  const href = (s: Filter, k = kind) => `/admin/feedback?status=${s}${k ? `&kind=${k}` : ''}`;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="page-title">Feedback</h1>
        <p className="mt-1 text-sm text-muted">From the Feedback button on every page. Newest first.</p>
      </div>
      <nav className="flex flex-wrap items-center gap-2 text-sm" aria-label="Filter feedback">
        {STATUSES.map((s) => (
          <Link
            key={s}
            href={href(s)}
            className={cn(
              'rounded-full border px-3 py-1.5 capitalize',
              s === status ? 'border-action bg-action text-action-fg' : 'border-border hover:bg-surface-2',
            )}
          >
            {s} ({count(s)})
          </Link>
        ))}
        <span className="mx-1 text-muted">·</span>
        {(['bug', 'idea', 'other'] as const).map((k) => (
          <Link
            key={k}
            href={href(status, kind === k ? undefined : k)}
            className={cn(
              'rounded-full px-3 py-1.5 capitalize',
              kind === k ? KIND_STYLE[k] + ' ring-1 ring-current' : 'hover:bg-surface-2',
            )}
          >
            {k}
          </Link>
        ))}
      </nav>
      {(rows ?? []).length === 0 ? (
        <p className="glass p-8 text-center text-sm text-muted">Nothing here.</p>
      ) : (
        <ul className="flex flex-col gap-3" data-testid="feedback-list">
          {(rows ?? []).map((r) => {
            const ctx = (r.context ?? {}) as Record<string, unknown>;
            const errors = Array.isArray(ctx.errors) ? (ctx.errors as string[]) : [];
            return (
              <li key={r.id} className="glass flex flex-col gap-2 p-4">
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                  <span
                    className={cn(
                      'rounded-full px-2 py-0.5 font-semibold capitalize',
                      KIND_STYLE[r.kind] ?? KIND_STYLE.other,
                    )}
                  >
                    {r.kind}
                  </span>
                  <LocalTime iso={r.created_at} time className="font-mono" />
                  <span>
                    ·{' '}
                    {r.user_id
                      ? (who.get(r.user_id) ?? 'a member')
                      : r.email
                        ? `signed out · ${r.email}`
                        : 'signed out'}
                  </span>
                  {r.page ? <span className="font-mono">· {r.page}</span> : null}
                </div>
                <p className="text-sm whitespace-pre-wrap">{r.message}</p>
                <details className="text-xs text-muted">
                  <summary className="cursor-pointer">
                    Context{errors.length ? ` · ${errors.length} recent error${errors.length === 1 ? '' : 's'}` : ''}
                  </summary>
                  <dl className="mt-1 grid grid-cols-[7rem_minmax(0,1fr)] gap-x-3 gap-y-0.5">
                    {Object.entries(ctx).map(([k, v]) => (
                      <div key={k} className="contents">
                        <dt className="font-medium">{k}</dt>
                        <dd className="break-words font-mono">
                          {Array.isArray(v) ? (v.length ? v.join(' | ') : '—') : String(v)}
                        </dd>
                      </div>
                    ))}
                    {r.couple_id ? (
                      <div className="contents">
                        <dt className="font-medium">couple</dt>
                        <dd className="font-mono">{r.couple_id}</dd>
                      </div>
                    ) : null}
                  </dl>
                </details>
                <FeedbackRowActions id={r.id} status={r.status as 'new' | 'seen' | 'done'} note={r.admin_note} />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
