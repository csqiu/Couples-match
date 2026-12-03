-- Declining an invite (DECISIONS #154). The invited person can say no and stay where they
-- are: the invite stops working (every email of it to their address), it leaves their
-- banner, and the partner who sent it sees that it was declined.

alter table public.invites add column declined_at timestamptz;

create function public.decline_invite_core(p_invite uuid)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  inv public.invites%rowtype;
  my_email text;
begin
  if me is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;
  select * into inv from public.invites where id = p_invite for update;
  if not found or inv.revoked_at is not null or inv.accepted_at is not null then
    raise exception 'invite_invalid' using errcode = 'P0001';
  end if;
  select lower(u.email) into my_email from auth.users u where u.id = me;
  if my_email is distinct from lower(inv.email::text) then
    raise exception 'invite_email_mismatch' using errcode = 'P0001',
      detail = 'Sign in with the email address the invite was sent to.';
  end if;
  update public.invites set declined_at = now(), revoked_at = now()
  where couple_id = inv.couple_id and lower(email::text) = my_email
    and accepted_at is null and revoked_at is null;
end;
$$;
revoke all on function public.decline_invite_core(uuid) from public, anon, authenticated;

-- From the invite email's link.
create function public.decline_invite(p_token text)
returns void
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
  perform public.decline_invite_core(v_id);
end;
$$;
revoke all on function public.decline_invite(text) from public, anon;
grant execute on function public.decline_invite(text) to authenticated;

-- From the banner inside the app.
create function public.decline_my_invite(p_invite uuid)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.my_pending_invites() m where m.invite_id = p_invite) then
    raise exception 'invite_invalid' using errcode = 'P0001';
  end if;
  perform public.decline_invite_core(p_invite);
end;
$$;
revoke all on function public.decline_my_invite(uuid) from public, anon;
grant execute on function public.decline_my_invite(uuid) to authenticated;

-- invite_preview says 'declined' for a declined invite.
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
    exists (select 1 from auth.users u where lower(u.email) = lower(i.email::text))
  from public.invites i
  join public.couples c on c.id = i.couple_id
  left join public.profiles p on p.user_id = c.partner_a
  where i.token_hash = extensions.digest(p_token, 'sha256');
$$;
