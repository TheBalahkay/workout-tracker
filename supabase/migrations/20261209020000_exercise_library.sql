-- Exercise library clean-up: form video links, and an admin-only merge for duplicate exercises.

-- Form reference videos: one shared link per exercise, plus an optional personal one.
alter table public.exercises
  add column video_url text check (video_url ~ '^https://' and char_length(video_url) <= 500),
  -- Set when an admin merges this exercise into another; the row stays (archived) so old offline
  -- drafts that still point at it can save.
  add column merged_into integer references public.exercises (id) on delete set null;
alter table public.exercise_settings
  add column video_url text check (video_url ~ '^https://' and char_length(video_url) <= 500);

create index exercises_merged_into_idx on public.exercises (merged_into);

-- Moves every logged set, routine slot, pain log and personal setting from one exercise to
-- another, then archives the old one. Definer (it rewrites everyone's rows), so it lives in the
-- private schema, checks for an admin itself, and is reached through the invoker wrapper below.
create or replace function private.merge_exercises(p_from integer, p_into integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_from public.exercises;
  v_into public.exercises;
begin
  if not (select private.is_admin()) then
    raise exception 'Only admins can merge exercises.';
  end if;
  select * into v_from from public.exercises where id = p_from;
  select * into v_into from public.exercises where id = p_into;
  if v_from.id is null or v_into.id is null or p_from = p_into then
    raise exception 'Pick two different exercises.';
  end if;
  if v_from.unit <> v_into.unit then
    raise exception 'Can''t merge exercises measured differently (% vs %).', v_from.unit, v_into.unit;
  end if;

  update public.session_exercises set exercise_id = p_into where exercise_id = p_from;
  update public.routine_items set exercise_id = p_into where exercise_id = p_from;
  update public.pain_logs set exercise_id = p_into where exercise_id = p_from;
  -- Personal settings: keep the ones already on the target; move the rest.
  delete from public.exercise_settings s
   where s.exercise_id = p_from
     and exists (select 1 from public.exercise_settings t where t.exercise_id = p_into and t.profile_id = s.profile_id);
  update public.exercise_settings set exercise_id = p_into where exercise_id = p_from;

  update public.exercises
     set video_url = coalesce(video_url, v_from.video_url),
         cues = coalesce(cues, v_from.cues)
   where id = p_into;
  update public.exercises set archived_at = coalesce(archived_at, now()), merged_into = p_into where id = p_from;
end;
$$;

revoke execute on function private.merge_exercises(integer, integer) from public, anon, authenticated;
grant execute on function private.merge_exercises(integer, integer) to authenticated;

create or replace function public.merge_exercises(p_from integer, p_into integer)
returns void
language sql
security invoker
set search_path = ''
as $$
  select private.merge_exercises(p_from, p_into)
$$;

revoke execute on function public.merge_exercises(integer, integer) from public, anon;
grant execute on function public.merge_exercises(integer, integer) to authenticated;
