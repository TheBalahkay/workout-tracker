-- PR controls:
--  * session_exercises.pr_excluded_reason — tag a logged exercise (bad form, pre-injury, …) so it
--    never counts as a PR or as the best to beat. It still shows in history and charts.
--  * exercise_settings.pr_since — only count PRs on or after this date for that exercise
--    (e.g. a fresh baseline after an injury).
-- Routine editing:
--  * save_routine(payload) — create or replace a routine and its items atomically.
--  * set_rotation(ids) — set the caller's rotation order in one call.

alter table public.session_exercises
  add column pr_excluded_reason text check (length(pr_excluded_reason) between 1 and 80);

alter table public.exercise_settings
  add column pr_since date;

-- save_session: identical to the previous version, but preserves pr_excluded_reason.
create or replace function public.save_session(payload jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_profile    uuid := private.current_profile_id();
  v_session    uuid := (payload ->> 'id')::uuid;
  v_ex         jsonb;
  v_set        jsonb;
  v_ex_pos     smallint := 0;
  v_set_no     smallint;
begin
  if v_profile is null then
    raise exception 'Only members can save workouts.';
  end if;

  insert into public.sessions (id, profile_id, routine_id, performed_on, started_at, finished_at, notes)
  values (
    v_session,
    v_profile,
    nullif(payload ->> 'routine_id', '')::uuid,
    (payload ->> 'performed_on')::date,
    (payload ->> 'started_at')::timestamptz,
    (payload ->> 'finished_at')::timestamptz,
    nullif(payload ->> 'notes', '')
  )
  on conflict (id) do update set
    routine_id   = excluded.routine_id,
    performed_on = excluded.performed_on,
    started_at   = excluded.started_at,
    finished_at  = excluded.finished_at,
    notes        = excluded.notes;

  delete from public.session_exercises where session_id = v_session;

  for v_ex in select value from jsonb_array_elements(coalesce(payload -> 'exercises', '[]'::jsonb))
  loop
    v_ex_pos := v_ex_pos + 1;
    insert into public.session_exercises
      (id, session_id, profile_id, position, exercise_id, superset_group, notes, pr_excluded_reason)
    values (
      (v_ex ->> 'id')::uuid,
      v_session,
      v_profile,
      v_ex_pos,
      (v_ex ->> 'exercise_id')::bigint,
      (v_ex ->> 'superset_group')::smallint,
      nullif(v_ex ->> 'notes', ''),
      nullif(v_ex ->> 'pr_excluded_reason', '')
    );

    v_set_no := 0;
    for v_set in select value from jsonb_array_elements(coalesce(v_ex -> 'sets', '[]'::jsonb))
    loop
      v_set_no := v_set_no + 1;
      insert into public.sets (id, session_exercise_id, profile_id, set_number, reps, weight, rir, duration_sec, completed_at)
      values (
        (v_set ->> 'id')::uuid,
        (v_ex ->> 'id')::uuid,
        v_profile,
        v_set_no,
        (v_set ->> 'reps')::numeric,
        (v_set ->> 'weight')::numeric,
        (v_set ->> 'rir')::smallint,
        (v_set ->> 'duration_sec')::integer,
        (v_set ->> 'completed_at')::timestamptz
      );
    end loop;
  end loop;

  if (payload ->> 'body_weight') is not null then
    insert into public.body_weights (profile_id, measured_on, weight_lbs)
    values (v_profile, (payload ->> 'performed_on')::date, (payload ->> 'body_weight')::numeric)
    on conflict (profile_id, measured_on) do update set weight_lbs = excluded.weight_lbs;
  end if;
end;
$$;

-- Payload: { "id": uuid, "name": text, "notes": text | null, "forked_from": uuid | null,
--            "items": [{ "exercise_id": int, "set_count": int, "target_reps": int | null,
--                        "superset_group": int | null }] }
create or replace function public.save_routine(payload jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_profile uuid := private.current_profile_id();
  v_routine uuid := coalesce((payload ->> 'id')::uuid, gen_random_uuid());
  v_item    jsonb;
  v_pos     smallint := 0;
begin
  if v_profile is null then
    raise exception 'Only members can save routines.';
  end if;

  insert into public.routines (id, owner_id, name, notes, forked_from)
  values (
    v_routine,
    v_profile,
    trim(payload ->> 'name'),
    nullif(payload ->> 'notes', ''),
    nullif(payload ->> 'forked_from', '')::uuid
  )
  on conflict (id) do update set
    name  = excluded.name,
    notes = excluded.notes;

  delete from public.routine_items where routine_id = v_routine;

  for v_item in select value from jsonb_array_elements(coalesce(payload -> 'items', '[]'::jsonb))
  loop
    v_pos := v_pos + 1;
    insert into public.routine_items
      (routine_id, owner_id, position, exercise_id, set_count, target_reps, superset_group)
    values (
      v_routine,
      v_profile,
      v_pos,
      (v_item ->> 'exercise_id')::bigint,
      coalesce((v_item ->> 'set_count')::smallint, 2),
      (v_item ->> 'target_reps')::smallint,
      (v_item ->> 'superset_group')::smallint
    );
  end loop;

  return v_routine;
end;
$$;

create or replace function public.set_rotation(routine_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_profile uuid := private.current_profile_id();
begin
  if v_profile is null then
    raise exception 'Only members can change their rotation.';
  end if;

  update public.routines set rotation_position = null
   where owner_id = v_profile and rotation_position is not null;

  update public.routines r
     set rotation_position = o.ord
    from unnest(routine_ids) with ordinality as o(id, ord)
   where r.id = o.id and r.owner_id = v_profile;
end;
$$;

revoke execute on function public.save_routine(jsonb), public.set_rotation(uuid[]) from public, anon;
grant execute on function public.save_routine(jsonb), public.set_rotation(uuid[]) to authenticated;
