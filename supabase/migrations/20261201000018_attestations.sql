-- Applicant statement. Before starting or joining a couple, each person ticks two
-- statements (they're applying to that year's NRMP match as part of a couple; Pairwise
-- isn't the NRMP and they certify in R3 themselves). We keep who agreed, when, for
-- which match year, and the exact wording they saw.
--
-- Enforced here, not only in the app: a couple can't be started, and an invite can't be
-- accepted, without a statement for that match year. Rows written by the database owner
-- (no signed-in user, e.g. admin fixes in the SQL editor) are not checked.

create table public.attestations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  match_year int not null,
  statement text not null check (length(statement) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index attestations_user_year_idx on public.attestations (user_id, match_year);

alter table public.attestations enable row level security;
revoke all on public.attestations from public, anon, authenticated;
grant select on public.attestations to authenticated;
create policy "read own attestations" on public.attestations for select to authenticated
  using (user_id = (select auth.uid()));

-- The only way in: records a statement for the signed-in user, stamped now.
create or replace function public.record_attestation(p_match_year int, p_statement text)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if p_match_year is null or p_match_year < 2000 or p_match_year > 2100 then
    raise exception 'invalid_match_year' using errcode = '22023';
  end if;
  insert into public.attestations (user_id, match_year, statement)
  values ((select auth.uid()), p_match_year, btrim(p_statement));
end;
$$;
revoke all on function public.record_attestation(int, text) from public, anon, authenticated;
grant execute on function public.record_attestation(int, text) to authenticated;

create or replace function public.require_attestation()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid;
begin
  if (select auth.uid()) is null then
    return new;
  end if;
  if tg_op = 'INSERT' then
    v_user := new.partner_a;
  elsif old.partner_b is null and new.partner_b is not null then
    v_user := new.partner_b;
  else
    return new;
  end if;
  if not exists (
    select 1 from public.attestations a where a.user_id = v_user and a.match_year = new.match_year
  ) then
    raise exception 'attestation_required' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.require_attestation() from public, anon, authenticated;

create trigger couples_require_attestation
  before insert or update of partner_b on public.couples
  for each row execute function public.require_attestation();
