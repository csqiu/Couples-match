-- An invite link creates an account only if our server emailed it (DECISIONS #178).
--
-- join-invite treats holding the link as proof of owning the invited address. But
-- create_invite returns the token to whoever calls it, so the inviter could make a link for
-- any address and use it themselves. emailed_at marks the links that went to the inbox.
-- Only the service role sets it, from send-invite, once the email provider has accepted.
--
-- Links without it (made by calling create_invite directly, in local development, or sent
-- before this migration) still work, but the person signs in with an emailed code first.

alter table public.invites add column emailed_at timestamptz;

create function public.mark_invite_emailed(p_invite uuid)
returns void
language sql volatile security definer set search_path = ''
as $$
  update public.invites set emailed_at = now() where id = p_invite and emailed_at is null;
$$;
revoke all on function public.mark_invite_emailed(uuid) from public, anon, authenticated;
grant execute on function public.mark_invite_emailed(uuid) to service_role;

-- What join-invite checks. A link we didn't email is as good as no link.
create or replace function public.invite_for_join(p_token text)
returns table (email text, status text, has_account boolean)
language sql stable security definer set search_path = ''
as $$
  select
    i.email::text,
    case
      when i.emailed_at is null then 'invalid'
      when i.revoked_at is not null or i.accepted_at is not null then 'invalid'
      when i.expires_at <= now() then 'expired'
      when c.status <> 'pending' or c.partner_b is not null then 'invalid'
      else 'valid'
    end,
    exists (select 1 from auth.users u where lower(u.email) = lower(i.email::text))
  from public.invites i
  join public.couples c on c.id = i.couple_id
  where i.token_hash = extensions.digest(p_token, 'sha256');
$$;

-- has_account decides between "Create Account and Join" and signing in. A link we didn't
-- email always says true: the person must sign in, and the inviter can't use it to look up
-- who has an account.
create or replace function public.invite_preview(p_token text)
returns table (
  status text, inviter_name text, invited_email text, match_type public.match_type, match_name text, match_year int,
  has_account boolean
)
language sql stable security definer set search_path = ''
as $$
  select
    case
      when i.declined_at is not null then 'declined'
      when i.revoked_at is not null then 'revoked'
      when i.accepted_at is not null then 'accepted'
      when c.status <> 'pending' or c.partner_b is not null then 'revoked'
      when i.expires_at <= now() then 'expired'
      else 'valid'
    end,
    coalesce(p.display_name, 'Your partner'),
    i.email::text,
    c.match_type,
    c.match_name,
    c.match_year,
    i.emailed_at is null or exists (select 1 from auth.users u where lower(u.email) = lower(i.email::text))
  from public.invites i
  join public.couples c on c.id = i.couple_id
  left join public.profiles p on p.user_id = c.partner_a
  where i.token_hash = extensions.digest(p_token, 'sha256');
$$;
