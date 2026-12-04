-- Invites work like joining a party (DECISIONS #152).
--
-- 1. Accepting an invite while you're in another couple for the same match year moves you:
--    that couple ends (your own list is saved and comes along, as on any leave), then you
--    join. A couple that is still waiting for a partner ends without asking; leaving a
--    partner needs p_leave_current = true, which the app sends only after saying so.
-- 2. Resending an invite to the same address keeps the earlier emails working. A new
--    address, or Cancel Invite, still closes every open invite. One resend per 2 minutes.
-- 3. invite_preview says an invite isn't valid once its couple has ended or is full.
-- 4. my_pending_invites lists one invite per couple.

-- 1. ------------------------------------------------------------------------
drop function public.accept_my_invite(uuid);
drop function public.accept_invite(text);
drop function public.accept_invite_core(uuid);

create function public.accept_invite_core(p_invite uuid, p_leave_current boolean default false)
returns uuid
language plpgsql volatile security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  inv public.invites%rowtype;
  cpl public.couples%rowtype;
  mine public.couples%rowtype;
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

  select s.* into spec_a from public.profiles p join public.specialties s on s.code = p.specialty where p.user_id = cpl.partner_a;
  select s.* into spec_b from public.profiles p join public.specialties s on s.code = p.specialty where p.user_id = me;
  if spec_b.code is not null and (spec_b.match_type <> cpl.match_type::text or spec_b.match_name <> cpl.match_name) then
    raise exception 'different_match' using errcode = 'P0001',
      detail = 'Both partners must be in the same NRMP match.';
  end if;

  -- One couple per match year: leave the one I'm in first.
  select * into mine from public.couples c
  where c.match_year = cpl.match_year and c.status <> 'dissolved' and c.id <> cpl.id and me in (c.partner_a, c.partner_b)
  for update;
  if found then
    if mine.partner_a is not null and mine.partner_b is not null and not p_leave_current then
      raise exception 'in_active_couple' using errcode = 'P0001',
        detail = 'You are in a couple with a partner. Leave it to join this one.';
    end if;
    update public.invites set revoked_at = now() where couple_id = mine.id and accepted_at is null and revoked_at is null;
    update public.couples set status = 'dissolved', dissolved_at = now() where id = mine.id;
  end if;

  update public.couples
    set partner_b = me, status = 'active', activated_at = now()
    where id = cpl.id;
  update public.invites set accepted_at = now() where id = inv.id;
  -- Other emails of the same invite stop working.
  update public.invites set revoked_at = now() where couple_id = cpl.id and accepted_at is null and revoked_at is null;
  return cpl.id;
end;
$$;
revoke all on function public.accept_invite_core(uuid, boolean) from public, anon, authenticated;

create function public.accept_invite(p_token text, p_leave_current boolean default false)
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
  return public.accept_invite_core(v_id, p_leave_current);
end;
$$;
revoke all on function public.accept_invite(text, boolean) from public, anon;
grant execute on function public.accept_invite(text, boolean) to authenticated;

-- 4. ------------------------------------------------------------------------
create or replace function public.my_pending_invites()
returns table (
  invite_id uuid, inviter_name text, match_type public.match_type, match_name text, match_year int, expires_at timestamptz
)
language sql stable security definer set search_path = ''
as $$
  select distinct on (c.id) i.id, coalesce(p.display_name, 'Your partner'), c.match_type, c.match_name, c.match_year, i.expires_at
  from public.invites i
  join public.couples c on c.id = i.couple_id
  left join public.profiles p on p.user_id = c.partner_a
  where lower(i.email::text) = (select lower(u.email) from auth.users u where u.id = (select auth.uid()))
    and i.revoked_at is null and i.accepted_at is null and i.expires_at > now()
    and c.status = 'pending' and c.partner_b is null and c.partner_a <> (select auth.uid())
  order by c.id, i.created_at desc;
$$;

create function public.accept_my_invite(p_invite uuid, p_leave_current boolean default false)
returns uuid
language plpgsql volatile security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.my_pending_invites() m where m.invite_id = p_invite) then
    raise exception 'invite_invalid' using errcode = 'P0001';
  end if;
  return public.accept_invite_core(p_invite, p_leave_current);
end;
$$;
revoke all on function public.accept_my_invite(uuid, boolean) from public, anon, authenticated;
grant execute on function public.accept_my_invite(uuid, boolean) to authenticated;

-- 2. ------------------------------------------------------------------------
create or replace function public.create_invite(p_couple uuid, p_email text)
returns table (invite_id uuid, token text, expires_at timestamptz)
language plpgsql volatile security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  cpl public.couples%rowtype;
  my_email text;
  v_token text;
  v_id uuid;
  v_expires timestamptz := now() + interval '7 days';
  v_last timestamptz;
begin
  if me is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;
  select * into cpl from public.couples where id = p_couple for update;
  if not found or cpl.partner_a is distinct from me then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if cpl.status <> 'pending' or cpl.partner_b is not null then
    raise exception 'couple_not_pending' using errcode = 'P0001';
  end if;
  p_email := lower(trim(p_email));
  if p_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'invalid_email' using errcode = 'P0001';
  end if;
  select lower(u.email) into my_email from auth.users u where u.id = me;
  if p_email = my_email then
    raise exception 'cannot_invite_self' using errcode = 'P0001';
  end if;

  -- One email per 2 minutes to the same address.
  select max(i.created_at) into v_last from public.invites i
  where i.couple_id = p_couple and lower(i.email::text) = p_email and i.accepted_at is null and i.revoked_at is null;
  if v_last is not null and v_last > now() - interval '2 minutes' then
    raise exception 'resend_too_soon' using errcode = 'P0001',
      detail = ceil(extract(epoch from (v_last + interval '2 minutes' - now())))::text;
  end if;

  -- A different address replaces the invite; the same address keeps earlier emails working.
  update public.invites set revoked_at = now()
  where couple_id = p_couple and accepted_at is null and revoked_at is null and lower(email::text) <> p_email;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.invites (couple_id, email, token_hash, expires_at, created_by)
  values (p_couple, p_email, extensions.digest(v_token, 'sha256'), v_expires, me)
  returning id into v_id;

  return query select v_id, v_token, v_expires;
end;
$$;

-- Cancel Invite closes every open invite of the couple (each resend made one).
create or replace function public.revoke_invite(p_invite uuid)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_couple uuid;
begin
  select i.couple_id into v_couple
  from public.invites i join public.couples c on c.id = i.couple_id
  where i.id = p_invite and c.partner_a = (select auth.uid());
  if v_couple is null then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  update public.invites set revoked_at = now()
  where couple_id = v_couple and accepted_at is null and revoked_at is null;
end;
$$;

-- 3. ------------------------------------------------------------------------
create or replace function public.invite_preview(p_token text)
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
      when c.status <> 'pending' or c.partner_b is not null then 'revoked'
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
