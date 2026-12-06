'use server';
import { createClient } from '@/lib/supabase/server';

export interface FeedbackInput {
  kind: 'bug' | 'idea' | 'other';
  message: string;
  /** The page it was sent from (path and query, tokens removed by the client). */
  page: string;
  /** A way to reply, from someone who isn't signed in. */
  email?: string;
  /** Browser, window size, theme, recent errors… (see FeedbackButton). */
  context: Record<string, unknown>;
}

/** Keeps the context small and plain: short strings, numbers, booleans, and lists of them. */
function tidy(context: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const clean = (v: unknown): unknown =>
    typeof v === 'string'
      ? v.slice(0, 500)
      : typeof v === 'number' || typeof v === 'boolean'
        ? v
        : Array.isArray(v)
          ? v.slice(0, 10).map(clean)
          : undefined;
  for (const [k, v] of Object.entries(context).slice(0, 30)) {
    const c = clean(v);
    if (c !== undefined) out[k.slice(0, 40)] = c;
  }
  return out;
}

/** Saves a piece of feedback or a bug report (testing phase). Works signed in or out. */
export async function sendFeedback(input: FeedbackInput): Promise<{ error?: string }> {
  const kind = ['bug', 'idea', 'other'].includes(input.kind) ? input.kind : 'other';
  const message = String(input.message ?? '')
    .trim()
    .slice(0, 5000);
  if (!message) return { error: 'Write a few words first.' };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  // The sender's couple, if they have one, so a report can be looked at with their list.
  let coupleId: string | null = null;
  if (user) {
    const { data } = await supabase
      .from('couples')
      .select('id')
      .neq('status', 'dissolved')
      .order('created_at', { ascending: false })
      .limit(1);
    coupleId = data?.[0]?.id ?? null;
  }
  const email = String(input.email ?? '')
    .trim()
    .slice(0, 320);
  const { error } = await supabase.from('feedback').insert({
    user_id: user?.id ?? null,
    couple_id: coupleId,
    kind,
    message,
    page: String(input.page ?? '').slice(0, 500) || null,
    email: !user && /^[^@\s]+@[^@\s]+$/.test(email) ? email : null,
    context: {
      ...tidy(input.context ?? {}),
      version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? 'local',
      env: process.env.VERCEL_ENV ?? 'local',
    } as never,
  });
  if (error) {
    return {
      error: error.message.includes('feedback_rate_limited')
        ? 'That’s a lot of feedback in one hour. Please try again a little later.'
        : 'Couldn’t send it. Please try again.',
    };
  }
  return {};
}
