-- Feedback and bug reports from the floating "Feedback" button on every page (testing phase).
--
-- Anyone can send one, signed in or not (the landing page and sign-in have bugs too);
-- only admins can read them and mark them seen or done. Each row records the page it
-- was sent from and a little context (browser, window size, theme, app version, recent
-- errors) so a report can be reproduced without asking.

create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  -- Set from the session, never from the client (see the insert policies).
  user_id uuid references auth.users (id) on delete set null,
  couple_id uuid references public.couples (id) on delete set null,
  kind text not null check (kind in ('bug', 'idea', 'other')),
  message text not null check (char_length(btrim(message)) between 1 and 5000),
  page text check (page is null or char_length(page) <= 500),
  -- A way to reply, for someone who isn't signed in (optional).
  email text check (email is null or (char_length(email) <= 320 and email ~ '^[^@\s]+@[^@\s]+$')),
  context jsonb not null default '{}'::jsonb check (jsonb_typeof(context) = 'object' and pg_column_size(context) <= 16000),
  status text not null default 'new' check (status in ('new', 'seen', 'done')),
  admin_note text check (admin_note is null or char_length(admin_note) <= 2000)
);
create index feedback_created_idx on public.feedback (created_at desc);
create index feedback_status_idx on public.feedback (status, created_at desc);
create index feedback_user_idx on public.feedback (user_id);
create index feedback_couple_idx on public.feedback (couple_id);

alter table public.feedback enable row level security;

-- Signed in: as yourself, and for your own couple (or none).
create policy "members send feedback" on public.feedback for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (couple_id is null or public.is_couple_member(couple_id))
    and status = 'new' and admin_note is null
  );
-- Signed out: anonymous only.
create policy "visitors send feedback" on public.feedback for insert to anon
  with check (user_id is null and couple_id is null and status = 'new' and admin_note is null);

create policy "admins read feedback" on public.feedback for select to authenticated
  using (public.is_admin());
create policy "admins triage feedback" on public.feedback for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

grant insert (user_id, couple_id, kind, message, page, email, context) on public.feedback to anon, authenticated;
grant select on public.feedback to authenticated;
grant update (status, admin_note) on public.feedback to authenticated;

-- A light brake on floods: 20 an hour per signed-in person, 60 an hour from everyone signed out.
create or replace function public.feedback_rate_limit()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.user_id is not null then
    if (select count(*) from public.feedback f where f.user_id = new.user_id and f.created_at > now() - interval '1 hour') >= 20 then
      raise exception 'feedback_rate_limited' using errcode = 'P0001';
    end if;
  elsif (select count(*) from public.feedback f where f.user_id is null and f.created_at > now() - interval '1 hour') >= 60 then
    raise exception 'feedback_rate_limited' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.feedback_rate_limit() from public, anon, authenticated;

create trigger feedback_rate_limit
  before insert on public.feedback
  for each row execute function public.feedback_rate_limit();
