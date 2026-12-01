-- Lets the sign-in page say "not accepting new users" once the beta cap (migrations
-- 16–17) is reached. Returns only true/false: no counts or emails.
create or replace function public.beta_is_full()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((
    select s.signup_limit is not null and (
      select count(*) from auth.users u
      where (u.email is null or u.email not like '%@example.test')
        and not exists (select 1 from public.beta_invited_signups b where b.user_id = u.id)
    ) >= s.signup_limit
    from public.beta_settings s
  ), false);
$$;
revoke all on function public.beta_is_full() from public, anon, authenticated;
grant execute on function public.beta_is_full() to anon, authenticated;
