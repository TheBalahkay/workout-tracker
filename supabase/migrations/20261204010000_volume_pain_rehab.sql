-- v2 foundations:
--  * exercises.muscle_weights — fractional set credit per canonical muscle, e.g. {"chest":1,"triceps":0.5}.
--    Null means "derive from muscle_groups" (first listed = 1.0, the rest = 0.5).
--  * profiles.preferences — small per-user settings (volume thresholds, etc.).
--  * pain_logs, rehab_tracks, rehab_logs — health data, readable ONLY by its owner (unlike training
--    data, which the whole group can read).
--  * save_session now also writes pain ratings and rehab logs for the session, atomically.

alter table public.exercises add column muscle_weights jsonb
  check (muscle_weights is null or jsonb_typeof(muscle_weights) = 'object');

alter table public.profiles add column preferences jsonb not null default '{}'::jsonb
  check (jsonb_typeof(preferences) = 'object');

-- ── Pain ──────────────────────────────────────────────────────────────────────
create table public.pain_logs (
  id                   uuid primary key,
  profile_id           uuid not null references public.profiles (id) on delete cascade,
  exercise_id          bigint not null references public.exercises (id),
  session_exercise_id  uuid references public.session_exercises (id) on delete cascade,
  logged_on            date not null,
  rating               smallint not null check (rating between 0 and 10),
  note                 text check (length(note) <= 500),
  created_at           timestamptz not null default now()
);

create index pain_logs_profile_date_idx on public.pain_logs (profile_id, logged_on desc);
create index pain_logs_exercise_id_idx on public.pain_logs (exercise_id);
create index pain_logs_session_exercise_id_idx on public.pain_logs (session_exercise_id);

-- ── Rehab ─────────────────────────────────────────────────────────────────────
-- steps: [{ "name", "prescription", "advance", "regress", "url" }] copied from a template at
-- creation so each person can edit their own ladder.
create table public.rehab_tracks (
  id              uuid primary key default gen_random_uuid(),
  profile_id      uuid not null references public.profiles (id) on delete cascade,
  title           text not null check (length(trim(title)) > 0),
  body_area       text not null,
  template_key    text,
  steps           jsonb not null default '[]'::jsonb check (jsonb_typeof(steps) = 'array'),
  current_step    smallint not null default 0 check (current_step >= 0),
  baseline_pain   smallint check (baseline_pain between 0 and 10),
  equipment       text,
  integration     text not null default 'warmup' check (integration in ('warmup', 'finisher', 'daily')),
  routine_ids     uuid[] not null default '{}',
  started_on      date not null default current_date,
  archived_at     timestamptz,
  created_at      timestamptz not null default now()
);

create index rehab_tracks_profile_id_idx on public.rehab_tracks (profile_id);

create table public.rehab_logs (
  id           uuid primary key,
  profile_id   uuid not null references public.profiles (id) on delete cascade,
  track_id     uuid not null references public.rehab_tracks (id) on delete cascade,
  session_id   uuid references public.sessions (id) on delete set null,
  step_index   smallint not null check (step_index >= 0),
  logged_on    date not null,
  completed    boolean not null default true,
  pain         smallint check (pain between 0 and 10),
  note         text check (length(note) <= 500),
  created_at   timestamptz not null default now()
);

create index rehab_logs_track_date_idx on public.rehab_logs (track_id, logged_on desc);
create index rehab_logs_profile_id_idx on public.rehab_logs (profile_id);
create index rehab_logs_session_id_idx on public.rehab_logs (session_id);

alter table public.pain_logs    enable row level security;
alter table public.rehab_tracks enable row level security;
alter table public.rehab_logs   enable row level security;

do $$
declare
  t text;
begin
  foreach t in array array['pain_logs', 'rehab_tracks', 'rehab_logs']
  loop
    execute format('revoke all on public.%I from anon', t);
    execute format(
      'create policy "owner reads" on public.%I for select to authenticated
         using (profile_id = (select private.current_profile_id()))', t);
    execute format(
      'create policy "owner inserts" on public.%I for insert to authenticated
         with check (profile_id = (select private.current_profile_id()))', t);
    execute format(
      'create policy "owner updates" on public.%I for update to authenticated
         using (profile_id = (select private.current_profile_id()))
         with check (profile_id = (select private.current_profile_id()))', t);
    execute format(
      'create policy "owner deletes" on public.%I for delete to authenticated
         using (profile_id = (select private.current_profile_id()))', t);
  end loop;
end;
$$;

-- ── save_session: + pain ratings per exercise, + rehab logs for the session ──
-- New optional payload fields:
--   exercises[].pain: { "id": uuid, "rating": 0-10, "note": text | null } | null
--   rehab_logs: [{ "id", "track_id", "step_index", "completed", "pain", "note" }]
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
