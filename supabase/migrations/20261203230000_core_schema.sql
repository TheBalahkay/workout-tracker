-- Core schema for the workout tracker.
--
-- Identity model: every person has a row in `profiles`. Imported history is attached to profiles
-- before those people ever sign in; `profiles.auth_user_id` is linked on first sign-in by email.
-- Access is invite-only: an email must be in `members` before it can sign up.
--
-- Access rules: any member can read everything (shared group experience); members can only write
-- rows they own.

-- ── Members allowlist ─────────────────────────────────────────────────────────
create table public.members (
  email      text primary key check (email = lower(email)),
  added_at   timestamptz not null default now()
);

-- ── Profiles ──────────────────────────────────────────────────────────────────
create table public.profiles (
  id            uuid primary key default gen_random_uuid(),
  auth_user_id  uuid unique references auth.users (id) on delete set null,
  email         text not null unique check (email = lower(email)),
  display_name  text not null,
  sex           text check (sex in ('male', 'female')),
  height_in     numeric(4, 1) check (height_in > 0),
  birth_year    smallint check (birth_year between 1900 and 2100),
  is_admin      boolean not null default false,
  created_at    timestamptz not null default now()
);

create or replace function public.current_profile_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.profiles where auth_user_id = (select auth.uid())
$$;

create or replace function public.is_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles where auth_user_id = (select auth.uid()))
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select is_admin from public.profiles where auth_user_id = (select auth.uid())),
    false
  )
$$;

-- Reject sign-ups that are not on the allowlist; link or create the profile otherwise.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(new.email);
begin
  if not exists (select 1 from public.members where email = v_email) then
    raise exception 'Iron is invite-only and % is not on the list yet.', v_email;
  end if;

  update public.profiles
     set auth_user_id = new.id
   where email = v_email and auth_user_id is null;

  if not found then
    insert into public.profiles (auth_user_id, email, display_name)
    values (
      new.id,
      v_email,
      coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(v_email, '@', 1))
    );
  end if;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ── Exercise library ──────────────────────────────────────────────────────────
-- category drives progression: strength = double progression on weight, amrap = beat max reps,
-- conditioning / rehab = no automatic progression (timed conditioning tracks fastest time).
create table public.exercises (
  id                bigint generated always as identity primary key,
  name              text not null check (length(trim(name)) > 0),
  unit              text not null default 'lbs' check (unit in ('lbs', 'kg', 'bw', 'sec', 'laps')),
  category          text not null default 'strength'
                      check (category in ('strength', 'amrap', 'conditioning', 'rehab')),
  muscle_groups     text[] not null default '{}',
  target_reps       smallint check (target_reps >= 0),
  weight_increment  numeric(5, 2) not null default 0 check (weight_increment >= 0),
  cues              text,
  created_by        uuid references public.profiles (id) on delete set null,
  archived_at       timestamptz,
  created_at        timestamptz not null default now()
);

create unique index exercises_name_unique on public.exercises (lower(name));
create index exercises_created_by_idx on public.exercises (created_by);

-- Personal overrides on top of the shared exercise defaults.
create table public.exercise_settings (
  profile_id        uuid not null references public.profiles (id) on delete cascade,
  exercise_id       bigint not null references public.exercises (id) on delete cascade,
  target_reps       smallint check (target_reps >= 0),
  weight_increment  numeric(5, 2) check (weight_increment >= 0),
  progression       text check (progression in ('weight', 'reps')),
  cues              text,
  primary key (profile_id, exercise_id)
);

create index exercise_settings_exercise_id_idx on public.exercise_settings (exercise_id);

-- ── Routines (workout templates) ──────────────────────────────────────────────
create table public.routines (
  id                 uuid primary key default gen_random_uuid(),
  owner_id           uuid not null references public.profiles (id) on delete cascade,
  name               text not null check (length(trim(name)) > 0),
  notes              text,
  rotation_position  smallint check (rotation_position > 0),
  forked_from        uuid references public.routines (id) on delete set null,
  archived_at        timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (id, owner_id)
);

create index routines_owner_id_idx on public.routines (owner_id);
create index routines_forked_from_idx on public.routines (forked_from);

create trigger routines_set_updated_at
  before update on public.routines
  for each row execute function public.set_updated_at();

create table public.routine_items (
  id              uuid primary key default gen_random_uuid(),
  routine_id      uuid not null,
  owner_id        uuid not null,
  position        smallint not null check (position > 0),
  exercise_id     bigint not null references public.exercises (id),
  set_count       smallint not null default 2 check (set_count between 1 and 10),
  target_reps     smallint check (target_reps >= 0),
  superset_group  smallint check (superset_group > 0),
  foreign key (routine_id, owner_id) references public.routines (id, owner_id) on delete cascade
);

create index routine_items_routine_idx on public.routine_items (routine_id, owner_id);
create index routine_items_owner_id_idx on public.routine_items (owner_id);
create index routine_items_exercise_id_idx on public.routine_items (exercise_id);

-- ── Logged training ───────────────────────────────────────────────────────────
-- IDs are generated on the device so offline retries are idempotent upserts.
create table public.sessions (
  id            uuid primary key,
  profile_id    uuid not null references public.profiles (id) on delete cascade,
  routine_id    uuid references public.routines (id) on delete set null,
  performed_on  date not null,
  started_at    timestamptz,
  finished_at   timestamptz,
  notes         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (id, profile_id)
);

create index sessions_profile_date_idx on public.sessions (profile_id, performed_on desc);
create index sessions_performed_on_idx on public.sessions (performed_on desc);
create index sessions_routine_id_idx on public.sessions (routine_id);

create trigger sessions_set_updated_at
  before update on public.sessions
  for each row execute function public.set_updated_at();

create table public.session_exercises (
  id              uuid primary key,
  session_id      uuid not null,
  profile_id      uuid not null,
  position        smallint not null check (position > 0),
  exercise_id     bigint not null references public.exercises (id),
  superset_group  smallint check (superset_group > 0),
  notes           text,
  foreign key (session_id, profile_id) references public.sessions (id, profile_id) on delete cascade,
  unique (id, profile_id)
);

create index session_exercises_session_idx on public.session_exercises (session_id, profile_id);
create index session_exercises_profile_exercise_idx on public.session_exercises (profile_id, exercise_id);
create index session_exercises_exercise_id_idx on public.session_exercises (exercise_id);

-- duration_sec / distance_m are reserved for timed and future cardio work.
create table public.sets (
  id                   uuid primary key,
  session_exercise_id  uuid not null,
  profile_id           uuid not null,
  set_number           smallint not null check (set_number > 0),
  reps                 numeric(6, 1) check (reps >= 0),
  weight               numeric(6, 2) check (weight >= 0),
  rir                  smallint check (rir between 0 and 10),
  duration_sec         integer check (duration_sec >= 0),
  distance_m           numeric(9, 2) check (distance_m >= 0),
  completed_at         timestamptz,
  foreign key (session_exercise_id, profile_id)
    references public.session_exercises (id, profile_id) on delete cascade,
  unique (session_exercise_id, set_number)
);

create index sets_profile_id_idx on public.sets (profile_id);

create table public.body_weights (
  profile_id   uuid not null references public.profiles (id) on delete cascade,
  measured_on  date not null,
  weight_lbs   numeric(5, 1) not null check (weight_lbs > 0),
  primary key (profile_id, measured_on)
);

-- ── Row level security ────────────────────────────────────────────────────────
alter table public.members           enable row level security;
alter table public.profiles          enable row level security;
alter table public.exercises         enable row level security;
alter table public.exercise_settings enable row level security;
alter table public.routines          enable row level security;
alter table public.routine_items     enable row level security;
alter table public.sessions          enable row level security;
alter table public.session_exercises enable row level security;
alter table public.sets              enable row level security;
alter table public.body_weights      enable row level security;

-- members: no policies — managed only from the dashboard / service role.

revoke all on all tables in schema public from anon;
revoke execute on all functions in schema public from anon, public;
grant execute on function public.current_profile_id(), public.is_member(), public.is_admin()
  to authenticated;

create policy "members read profiles" on public.profiles
  for select to authenticated using ((select public.is_member()));
create policy "update own profile" on public.profiles
  for update to authenticated
  using (id = (select public.current_profile_id()))
  with check (id = (select public.current_profile_id()) and is_admin = (select public.is_admin()));

create policy "members read exercises" on public.exercises
  for select to authenticated using ((select public.is_member()));
create policy "members add exercises" on public.exercises
  for insert to authenticated
  with check (created_by = (select public.current_profile_id()));
create policy "creator or admin edits exercises" on public.exercises
  for update to authenticated
  using (created_by = (select public.current_profile_id()) or (select public.is_admin()))
  with check (created_by = (select public.current_profile_id()) or (select public.is_admin()));

-- Same pattern for every table keyed by an owning profile column.
create policy "members read" on public.exercise_settings
  for select to authenticated using ((select public.is_member()));
create policy "owner writes" on public.exercise_settings
  for all to authenticated
  using (profile_id = (select public.current_profile_id()))
  with check (profile_id = (select public.current_profile_id()));

create policy "members read" on public.routines
  for select to authenticated using ((select public.is_member()));
create policy "owner writes" on public.routines
  for all to authenticated
  using (owner_id = (select public.current_profile_id()))
  with check (owner_id = (select public.current_profile_id()));

create policy "members read" on public.routine_items
  for select to authenticated using ((select public.is_member()));
create policy "owner writes" on public.routine_items
  for all to authenticated
  using (owner_id = (select public.current_profile_id()))
  with check (owner_id = (select public.current_profile_id()));

create policy "members read" on public.sessions
  for select to authenticated using ((select public.is_member()));
create policy "owner writes" on public.sessions
  for all to authenticated
  using (profile_id = (select public.current_profile_id()))
  with check (profile_id = (select public.current_profile_id()));

create policy "members read" on public.session_exercises
  for select to authenticated using ((select public.is_member()));
create policy "owner writes" on public.session_exercises
  for all to authenticated
  using (profile_id = (select public.current_profile_id()))
  with check (profile_id = (select public.current_profile_id()));

create policy "members read" on public.sets
  for select to authenticated using ((select public.is_member()));
create policy "owner writes" on public.sets
  for all to authenticated
  using (profile_id = (select public.current_profile_id()))
  with check (profile_id = (select public.current_profile_id()));

create policy "members read" on public.body_weights
  for select to authenticated using ((select public.is_member()));
create policy "owner writes" on public.body_weights
  for all to authenticated
  using (profile_id = (select public.current_profile_id()))
  with check (profile_id = (select public.current_profile_id()));
