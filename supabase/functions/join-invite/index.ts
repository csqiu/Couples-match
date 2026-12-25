// Supabase Edge Function (Deno): one-press join for an invited partner who has no account
// yet (DECISIONS #146).
//
// The invite email went to the invited address, so holding its link proves the person
// owns that address, just as a sign-in link does. invite_for_join refuses links our server
// didn't email, which the inviter could be holding (DECISIONS #178). Given a valid invite token for an address
// with no account, this creates the account and returns a one-time sign-in token for it.
// The web app uses that token at once (verifyOtp), records the applicant statement and
// accepts the invite, all in the one button press. Opening the invite link never calls this.
//
// Existing accounts are refused (409 has_account). The invite link lasts 7 days, and
// letting it sign into an account that already holds a rank list would make a forwarded
// email enough to get in. Those people sign in normally or accept from inside the app.
//
// POST { token: string }  →  { tokenHash, type }  |  { error }
//
// Called by the web server, not the browser. verify_jwt is off (config.toml): the caller
// has no session yet. SUPABASE_URL and SUPABASE_SECRET_KEYS (or the legacy
// SUPABASE_SERVICE_ROLE_KEY) are provided by the platform.

import { createClient } from 'npm:@supabase/supabase-js@2.119.2';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' });

  let token: unknown;
  try {
    token = (await req.json())?.token;
  } catch {
    return json(400, { error: 'invalid_json' });
  }
  if (typeof token !== 'string' || !/^[0-9a-f]{64}$/.test(token)) return json(400, { error: 'invite_invalid' });

  const secretKey =
    (JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default as string | undefined) ??
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!secretKey) return json(503, { error: 'not_configured' });
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, secretKey, { auth: { persistSession: false } });

  const { data, error } = await admin.rpc('invite_for_join', { p_token: token });
  const invite = data?.[0];
  if (error || !invite || invite.status === 'invalid') return json(400, { error: 'invite_invalid' });
  if (invite.status === 'expired') return json(400, { error: 'invite_expired' });
  if (invite.has_account) return json(409, { error: 'has_account' });

  // 'invite' creates the account (and sends nothing). It fails if the account appeared
  // since the check above, which reads the same as has_account.
  const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: 'invite', email: invite.email });
  if (linkError || !link?.properties?.hashed_token) {
    return json(409, { error: 'has_account' });
  }
  return json(200, { tokenHash: link.properties.hashed_token, type: link.properties.verification_type ?? 'invite' });
});
