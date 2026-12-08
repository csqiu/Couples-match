-- The dashboard counted answers by rows, so a question answered twice counted twice.
--
-- Answering a question again adds a row, and so does each partner when they answer
-- separately. The Compare step counts what the engine uses: one answer per question,
-- and none for a question the partners still disagree on. A closed list's count now
-- follows the same rule (the open list is counted the same way in the app).
--
-- Per question: an answer both agreed on settles it. Otherwise take each person's latest
-- answer; the question counts unless those answers pick different winners.

create or replace function public.list_draft_counts(p_couple uuid)
returns table (list_id uuid, programs jsonb, answers int, resolved int)
language sql stable security invoker set search_path = ''
as $$
  select l.id,
         coalesce((
           select jsonb_object_agg(u.user_id, u.n)
           from (
             select r->>'userId' as user_id, count(*) as n
             from jsonb_array_elements(coalesce(l.draft->'ranks', '[]'::jsonb)) r
             where r->>'userId' is not null
             group by 1
           ) u), '{}'::jsonb),
         (
           with c as (
             select least(e->>'left', e->>'right') || '#' || greatest(e->>'left', e->>'right') as question,
                    coalesce(e->>'answeredBy', '') as who,
                    coalesce((e->>'bothAgreed')::boolean, false) as agreed,
                    case e->>'winner' when 'left' then e->>'left' when 'right' then e->>'right' else '' end as won,
                    i
             from jsonb_array_elements(coalesce(l.draft->'comparisons', '[]'::jsonb)) with ordinality as t(e, i)
             where e->>'left' is not null and e->>'right' is not null
           ),
           latest as (
             select distinct on (c.question, c.who) c.question, c.won
             from c
             order by c.question, c.who, c.i desc
           ),
           per_question as (
             select latest.question, count(distinct latest.won) as winners
             from latest
             group by latest.question
           )
           select count(*)::int
           from per_question q
           where q.winners <= 1
              or exists (select 1 from c where c.question = q.question and c.agreed)
         ),
         jsonb_array_length(coalesce(l.draft->'exceptions', '[]'::jsonb))
  from public.rank_lists l
  where l.couple_id = p_couple and l.draft is not null;
$$;
