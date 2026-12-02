-- One-press join for invited partners, and invites shown inside the app (DECISIONS #146).
--
-- 1. invite_preview also says whether the invited address already has an account, so the
--    invite page knows whether to offer "Create Account and Join" or sign-in.
-- 2. invite_for_join: what the join-invite edge function needs. Service role only.
-- 3. my_pending_invites / accept_my_invite: a signed-in person sees invites sent to their
--    address inside the app and accepts by invite id. Their address is already proven by
--    signing in, so the emailed token isn't needed.
-- 4. accept_invite's checks move into accept_invite_core so both ways share them.

-- 1. ------------------------------------------------------------------------
drop function public.invite_preview(text);
create function public.invite_preview(p_token text)
returns table (
  status text, inviter_name text, invited_email text, match_type public.match_type, match_name text, match_year int,
  has_account boolean
)
language sql stable security definer set search_path = ''
as $$
  select
    case
      when i.revoked_at is not null then 'revoked'
      when i.accepted_at is not null then 'accepted'
      when i.expires_at <= now() then 'expired'
      else 'valid'
    end,
    coalesce(p.display_name, 'Your partner'),
    i.email::text,
    c.match_type,
    c.match_name,
    c.match_year,
    exists (select 1 from auth.users u where lower(u.email) = lower(i.email::text))
  from public.invites i
  join public.couples c on c.id = i.couple_id
  left join public.profiles p on p.user_id = c.partner_a
  where i.token_hash = extensions.digest(p_token, 'sha256');
$$;
revoke all on function public.invite_preview(text) from public;
grant execute on function public.invite_preview(text) to anon, authenticated;

-- 2. ------------------------------------------------------------------------
create or replace function public.invite_for_join(p_token text)
returns table (email text, status text, has_account boolean)
language sql stable security definer set search_path = ''
as $$
  select
    i.email::text,
    case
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
revoke all on function public.invite_for_join(text) from public, anon, authenticated;
grant execute on function public.invite_for_join(text) to service_role;

-- 4. ------------------------------------------------------------------------
-- The checks and the update, unchanged from accept_invite (migration 3), by invite id.
create or replace function public.accept_invite_core(p_invite uuid)
returns uuid
language plpgsql volatile security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  inv public.invites%rowtype;
  cpl public.couples%rowtype;
  my_email text;
  spec_a public.specialties%rowtype;
  spec_b public.specialties%rowtype;
begin
  if me is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;
  select * into inv from public.invites where id = p_invite for update;
  if not found or inv.revoked_at is not null or inv.accepted_at is not null then
    raise exception 'invite_invalid' using errcode = 'P0001';
  end if;
  if inv.expires_at <= now() then
    raise exception 'invite_expired' using errcode = 'P0001';
  end if;
  select lower(u.email) into my_email from auth.users u where u.id = me;
  if my_email is distinct from lower(inv.email::text) then
    raise exception 'invite_email_mismatch' using errcode = 'P0001',
      detail = 'Sign in with the email address the invite was sent to.';
  end if;
  select * into cpl from public.couples where id = inv.couple_id for update;
  if cpl.status <> 'pending' or cpl.partner_b is not null or cpl.partner_a = me then
    raise exception 'invite_invalid' using errcode = 'P0001';
  end if;

  -- Couples must be in the same match (when both partners have set a specialty).
  select s.* into spec_a from public.profiles p join public.specialties s on s.code = p.specialty where p.user_id = cpl.partner_a;
  select s.* into spec_b from public.profiles p join public.specialties s on s.code = p.specialty where p.user_id = me;
  if spec_b.code is not null and (spec_b.match_type <> cpl.match_type::text or spec_b.match_name <> cpl.match_name) then
    raise exception 'different_match' using errcode = 'P0001',
      detail = 'Both partners must be in the same NRMP match.';
  end if;

  update public.couples
    set partner_b = me, status = 'active', activated_at = now()
    where id = cpl.id;
  update public.invites set accepted_at = now() where id = inv.id;
  return cpl.id;
end;
$$;
revoke all on function public.accept_invite_core(uuid) from public, anon, authenticated;

create or replace function public.accept_invite(p_token text)
returns uuid
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;
  select id into v_id from public.invites where token_hash = extensions.digest(p_token, 'sha256');
  if v_id is null then
    raise exception 'invite_invalid' using errcode = 'P0001';
  end if;
  return public.accept_invite_core(v_id);
end;
$$;
revoke all on function public.accept_invite(text) from public, anon;
grant execute on function public.accept_invite(text) to authenticated;

-- 3. ------------------------------------------------------------------------
create or replace function public.my_pending_invites()
returns table (
  invite_id uuid, inviter_name text, match_type public.match_type, match_name text, match_year int, expires_at timestamptz
)
language sql stable security definer set search_path = ''
as $$
  select i.id, coalesce(p.display_name, 'Your partner'), c.match_type, c.match_name, c.match_year, i.expires_at
  from public.invites i
  join public.couples c on c.id = i.couple_id
  left join public.profiles p on p.user_id = c.partner_a
  where lower(i.email::text) = (select lower(u.email) from auth.users u where u.id = (select auth.uid()))
    and i.revoked_at is null and i.accepted_at is null and i.expires_at > now()
    and c.status = 'pending' and c.partner_b is null and c.partner_a <> (select auth.uid())
  order by i.created_at desc;
$$;
revoke all on function public.my_pending_invites() from public, anon, authenticated;
grant execute on function public.my_pending_invites() to authenticated;

create or replace function public.accept_my_invite(p_invite uuid)
returns uuid
language plpgsql volatile security definer set search_path = ''
as $$
begin
  -- Only invites sent to my own address (a stranger's id reads as invalid, not "wrong email").
  if not exists (select 1 from public.my_pending_invites() m where m.invite_id = p_invite) then
    raise exception 'invite_invalid' using errcode = 'P0001';
  end if;
  return public.accept_invite_core(p_invite);
end;
$$;
revoke all on function public.accept_my_invite(uuid) from public, anon, authenticated;
grant execute on function public.accept_my_invite(uuid) to authenticated;
