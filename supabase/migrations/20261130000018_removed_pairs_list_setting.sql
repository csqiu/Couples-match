-- Batch edit on the final list: pairs taken off by hand (the list setting removedPairs)
-- belong to a list, like the other list settings, so they're parked with it when another
-- list is opened and come back with it.
create or replace function public.list_setting_keys()
returns text[]
language sql immutable set search_path = ''
as $$
  select array['listLength', 'includedPairs', 'noMatchUnlocked', 'listOrder', 'deferredQuestions', 'flaggedQuestions', 'heldPrograms', 'removedPairs'];
$$;

revoke all on function public.list_setting_keys() from public, anon, authenticated;
