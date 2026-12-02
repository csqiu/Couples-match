import { NextResponse, type NextRequest } from 'next/server';
import { safeNext } from '@/lib/safe-next';
import { createClient } from '@/lib/supabase/server';
import { mightBeBetaFull, signupRefusal } from '@/lib/beta';
import { confirmPath, parseEmailLink } from '@/lib/email-link';

/**
 * Lands Google sign-in (PKCE code) and sign-in email links, then continues to `next`.
 * Email links are not used here: opening one only shows the confirm page, so an email
 * scanner that opens the link first doesn't use it up (DECISIONS #143).
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const next = safeNext(url.searchParams.get('next'));
  // A refused Google signup comes back with an error instead of a code: the beta cap, or a
  // real failure (DECISIONS #144).
  const errorDescription = url.searchParams.get('error_description');
  if (mightBeBetaFull(errorDescription)) {
    const { data: full } = await (await createClient()).rpc('beta_is_full');
    const refusal = signupRefusal(errorDescription, !!full);
    return NextResponse.redirect(new URL(`/login?error=${refusal === 'full' ? 'full' : 'signup'}`, url.origin));
  }

  const link = parseEmailLink(url.searchParams);
  if (link) return NextResponse.redirect(new URL(confirmPath(link), url.origin));

  const code = url.searchParams.get('code');
  if (!code) return NextResponse.redirect(new URL('/login?error=link', url.origin));
  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  return NextResponse.redirect(new URL(error ? '/login?error=link' : next, url.origin));
}
