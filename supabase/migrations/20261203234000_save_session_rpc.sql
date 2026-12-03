-- Save a whole workout (session + exercises + sets + optional body weight) in one transaction.
-- Runs as the caller (security invoker), so row-level security still applies to every write.
-- Re-saving the same session id replaces its exercises and sets, which makes offline retries and
-- edits idempotent.
--
-- Payload shape:
-- {
--   "id": uuid, "routine_id": uuid | null, "performed_on": "YYYY-MM-DD",
--   "started_at": timestamptz | null, "finished_at": timestamptz | null, "notes": text | null,
--   "body_weight": number | null,
--   "exercises": [{ "id": uuid, "exercise_id": int, "superset_group": int | null, "notes": text | null,
--                   "sets": [{ "id": uuid, "reps": n, "weight": n, "rir": n, "duration_sec": n,
--                              "completed_at": timestamptz }] }]
-- }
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
    insert into public.session_exercises (id, session_id, profile_id, position, exercise_id, superset_group, notes)
    values (
      (v_ex ->> 'id')::uuid,
      v_session,
      v_profile,
      v_ex_pos,
      (v_ex ->> 'exercise_id')::bigint,
      (v_ex ->> 'superset_group')::smallint,
      nullif(v_ex ->> 'notes', '')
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

revoke execute on function public.save_session(jsonb) from public, anon;
grant execute on function public.save_session(jsonb) to authenticated;
