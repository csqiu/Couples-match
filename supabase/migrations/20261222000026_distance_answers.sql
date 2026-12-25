-- "How much does being together matter to you?" Each partner answers for themselves, 1 to 5
-- (DECISIONS #177).
--
-- The answers are columns, not keys in couples.settings: either partner may save settings,
-- and nobody should be able to answer for the other. Members have no update right on these
-- columns; answer_distance() writes only the caller's own.
--
-- Both partners can read the row, so hiding an answer until both are in is done by the app,
-- the same as private tiers (#42).

alter table public.couples
  add column distance_answer_a smallint check (distance_answer_a between 1 and 5),
  add column distance_answer_b smallint check (distance_answer_b between 1 and 5);

-- Starting a couple is a direct insert, so make sure it can't arrive with answers filled in.
create or replace function public.clear_distance_answers()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.distance_answer_a := null;
  new.distance_answer_b := null;
  return new;
end;
$$;
create trigger couples_clear_distance_answers
  before insert on public.couples
  for each row execute function public.clear_distance_answers();

create or replace function public.answer_distance(p_couple uuid, p_level int)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if p_level is null or p_level not between 1 and 5 then
    raise exception 'invalid_level';
  end if;
  update public.couples
  set distance_answer_a = case when partner_a = me then p_level else distance_answer_a end,
      distance_answer_b = case when partner_b = me then p_level else distance_answer_b end
  where id = p_couple and status <> 'dissolved' and me in (partner_a, partner_b);
  if not found then
    raise exception 'not_allowed';
  end if;
end;
$$;

revoke execute on function public.answer_distance(uuid, int) from public, anon;
grant execute on function public.answer_distance(uuid, int) to authenticated;
revoke execute on function public.clear_distance_answers() from public, anon, authenticated;
