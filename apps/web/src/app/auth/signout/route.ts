import { NextResponse, type NextRequest } from 'next/server';
import { safeNext } from '@/lib/safe-next';
import { createClient } from '@/lib/supabase/server';

/**
 * Signs out on this device, then goes home — or, given `next` (and optionally `email`), to
 * sign-in with that page to come back to (bug log #41). "Sign Out and Switch Account" on an
 * invite goes straight back to the invite.
 */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  // This device only. The default ('global') also signs you out on every other device,
  // e.g. your phone, when you switch accounts on a laptop (DECISIONS #150).
  await supabase.auth.signOut({ scope: 'local' });
  const form = await request.formData().catch(() => null);
  const next = form?.get('next');
  let to = '/';
  if (typeof next === 'string' && safeNext(next).startsWith('/invite/')) {
    // Back to the invite itself: signed out, it offers one-press join to a new partner
    // and sign-in right there to anyone else (DECISIONS #146, #150).
    to = safeNext(next);
  } else if (typeof next === 'string' && next) {
    const params = new URLSearchParams({ next: safeNext(next) });
    const email = form?.get('email');
    if (typeof email === 'string' && /^[^@\s]+@[^@\s]+$/.test(email)) params.set('email', email);
    to = `/login?${params}`;
  }
  return NextResponse.redirect(new URL(to, request.nextUrl.origin), { status: 303 });
}
