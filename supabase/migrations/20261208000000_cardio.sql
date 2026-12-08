-- Cardio: a 'min' unit for duration-based conditioning (distinct from 'sec' timed efforts such as a
-- 500m row, where faster is better), optional output metrics on a set, and starter cardio exercises.

alter table public.exercises drop constraint exercises_unit_check;
alter table public.exercises add constraint exercises_unit_check
  check (unit in ('lbs', 'kg', 'bw', 'sec', 'laps', 'min'));

alter table public.sets
  add column calories integer check (calories >= 0),
  add column steps integer check (steps >= 0),
  add column floors integer check (floors >= 0),
  add column avg_hr smallint check (avg_hr between 30 and 250);

insert into public.exercises (name, unit, category, muscle_groups, muscle_weights, target_reps, weight_increment, created_by)
select v.name, 'min', 'conditioning', v.groups, null, null, 0, (select id from public.profiles where is_admin order by created_at limit 1)
from (values
  ('Stair Climber', array['Quads', 'Glutes', 'Calves']),
  ('Incline Walk', array['Calves', 'Glutes', 'Hamstrings']),
  ('Run', array['Quads', 'Calves', 'Hamstrings']),
  ('Bike', array['Quads', 'Glutes']),
  ('Rowing Machine', array['Back', 'Legs', 'Core']),
  ('Sled Push', array['Quads', 'Glutes', 'Calves']),
  ('HIIT / Circuit', array['Core', 'Legs'])
) as v(name, groups)
where not exists (select 1 from public.exercises e where lower(e.name) = lower(v.name));

create or replace function public.save_session(payload jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_profile    uuid := private.current_profile_id();
  v_session    uuid := (payload ->> 'id')::uuid;
  v_date       date := (payload ->> 'performed_on')::date;
  v_ex         jsonb;
  v_set        jsonb;
  v_log        jsonb;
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
    v_date,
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

  -- Cascades to sets and pain_logs for these exercises; both are re-inserted from the payload.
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
      insert into public.sets
        (id, session_exercise_id, profile_id, set_number, reps, weight, rir, duration_sec, distance_m,
         calories, steps, floors, avg_hr, completed_at)
      values (
        (v_set ->> 'id')::uuid,
        (v_ex ->> 'id')::uuid,
        v_profile,
        v_set_no,
        (v_set ->> 'reps')::numeric,
        (v_set ->> 'weight')::numeric,
        (v_set ->> 'rir')::smallint,
        (v_set ->> 'duration_sec')::integer,
        (v_set ->> 'distance_m')::numeric,
        (v_set ->> 'calories')::integer,
        (v_set ->> 'steps')::integer,
        (v_set ->> 'floors')::integer,
        (v_set ->> 'avg_hr')::smallint,
        (v_set ->> 'completed_at')::timestamptz
      );
    end loop;

    if jsonb_typeof(v_ex -> 'pain') = 'object' then
      insert into public.pain_logs (id, profile_id, exercise_id, session_exercise_id, logged_on, rating, note)
      values (
        (v_ex -> 'pain' ->> 'id')::uuid,
        v_profile,
        (v_ex ->> 'exercise_id')::bigint,
        (v_ex ->> 'id')::uuid,
        v_date,
        (v_ex -> 'pain' ->> 'rating')::smallint,
        nullif(v_ex -> 'pain' ->> 'note', '')
      )
      on conflict (id) do update set
        rating = excluded.rating, note = excluded.note, logged_on = excluded.logged_on,
        session_exercise_id = excluded.session_exercise_id;
    end if;
  end loop;

  delete from public.rehab_logs where session_id = v_session;
  for v_log in select value from jsonb_array_elements(coalesce(payload -> 'rehab_logs', '[]'::jsonb))
  loop
    insert into public.rehab_logs (id, profile_id, track_id, session_id, step_index, logged_on, completed, pain, note)
    values (
      (v_log ->> 'id')::uuid,
      v_profile,
      (v_log ->> 'track_id')::uuid,
      v_session,
      (v_log ->> 'step_index')::smallint,
      v_date,
      coalesce((v_log ->> 'completed')::boolean, true),
      (v_log ->> 'pain')::smallint,
      nullif(v_log ->> 'note', '')
    );
  end loop;

  if (payload ->> 'body_weight') is not null then
    insert into public.body_weights (profile_id, measured_on, weight_lbs)
    values (v_profile, v_date, (payload ->> 'body_weight')::numeric)
    on conflict (profile_id, measured_on) do update set weight_lbs = excluded.weight_lbs;
  end if;
end;
$$;
