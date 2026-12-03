-- Invite clean-up (DECISIONS #155).
--
-- 1. When an invite email can't be sent, send-invite withdraws that one invite only.
--    It used revoke_invite, which since migration 22 closes every open invite of the
--    couple, so a failed resend also killed the email the partner already had.
-- 2. When a couple ends (Leave, account deletion, joining another couple), its open
--    invites close too, so nothing stays open for a couple that no longer exists (the
--    beta cap, for one, lets anyone with an open invite sign up).

-- 1. ------------------------------------------------------------------------
create function public.withdraw_unsent_invite(p_invite uuid)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
begin
  update public.invites i set revoked_at = now()
  from public.couples c
  where i.id = p_invite and c.id = i.couple_id and c.partner_a = (select auth.uid())
    and i.accepted_at is null and i.revoked_at is null;
  if not found then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
end;
$$;
revoke all on function public.withdraw_unsent_invite(uuid) from public, anon;
grant execute on function public.withdraw_unsent_invite(uuid) to authenticated;

-- 2. ------------------------------------------------------------------------
create function public.close_invites_on_dissolve()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.invites set revoked_at = now()
  where couple_id = new.id and accepted_at is null and revoked_at is null;
  return null;
end;
$$;
revoke all on function public.close_invites_on_dissolve() from public, anon, authenticated;

create trigger close_invites_on_dissolve
  after update of status on public.couples
  for each row when (new.status = 'dissolved' and old.status <> 'dissolved')
  execute function public.close_invites_on_dissolve();

-- Couples that already ended.
update public.invites i set revoked_at = now()
from public.couples c
where c.id = i.couple_id and c.status = 'dissolved' and i.accepted_at is null and i.revoked_at is null;
