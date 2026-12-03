-- Address Supabase advisor findings on the core schema:
--  * Helper and trigger functions move to a `private` schema so they are not callable via the API.
--  * Owner write policies are split per command so each table has exactly one SELECT policy.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- ── Helpers ───────────────────────────────────────────────────────────────────
create or replace function private.current_profile_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.profiles where auth_user_id = (select auth.uid())
$$;

create or replace function private.is_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles where auth_user_id = (select auth.uid()))
$$;

create or replace function private.is_admin()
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

create or replace function private.handle_new_user()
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

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.current_profile_id(), private.is_member(), private.is_admin()
  to authenticated;

-- ── Re-point triggers ─────────────────────────────────────────────────────────
drop trigger on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

drop trigger routines_set_updated_at on public.routines;
create trigger routines_set_updated_at
  before update on public.routines
  for each row execute function private.set_updated_at();

drop trigger sessions_set_updated_at on public.sessions;
create trigger sessions_set_updated_at
  before update on public.sessions
  for each row execute function private.set_updated_at();

-- ── Rebuild policies ──────────────────────────────────────────────────────────
drop policy "members read profiles" on public.profiles;
drop policy "update own profile" on public.profiles;
drop policy "members read exercises" on public.exercises;
drop policy "members add exercises" on public.exercises;
drop policy "creator or admin edits exercises" on public.exercises;

create policy "members read" on public.profiles
  for select to authenticated using ((select private.is_member()));
create policy "owner updates" on public.profiles
  for update to authenticated
  using (id = (select private.current_profile_id()))
  with check (id = (select private.current_profile_id()) and is_admin = (select private.is_admin()));

create policy "members read" on public.exercises
  for select to authenticated using ((select private.is_member()));
create policy "members insert" on public.exercises
  for insert to authenticated
  with check (created_by = (select private.current_profile_id()));
create policy "creator or admin updates" on public.exercises
  for update to authenticated
  using (created_by = (select private.current_profile_id()) or (select private.is_admin()))
  with check (created_by = (select private.current_profile_id()) or (select private.is_admin()));

do $$
declare
  t record;
begin
  for t in
    select * from (values
      ('exercise_settings', 'profile_id'),
      ('routines',          'owner_id'),
      ('routine_items',     'owner_id'),
      ('sessions',          'profile_id'),
      ('session_exercises', 'profile_id'),
      ('sets',              'profile_id'),
      ('body_weights',      'profile_id')
    ) as v(tbl, owner_col)
  loop
    execute format('drop policy "members read" on public.%I', t.tbl);
    execute format('drop policy "owner writes" on public.%I', t.tbl);

    execute format(
      'create policy "members read" on public.%I for select to authenticated
         using ((select private.is_member()))', t.tbl);
    execute format(
      'create policy "owner inserts" on public.%I for insert to authenticated
         with check (%I = (select private.current_profile_id()))', t.tbl, t.owner_col);
    execute format(
      'create policy "owner updates" on public.%I for update to authenticated
         using (%I = (select private.current_profile_id()))
         with check (%I = (select private.current_profile_id()))', t.tbl, t.owner_col, t.owner_col);
    execute format(
      'create policy "owner deletes" on public.%I for delete to authenticated
         using (%I = (select private.current_profile_id()))', t.tbl, t.owner_col);
  end loop;
end;
$$;

-- ── Remove the old public functions ───────────────────────────────────────────
drop function public.handle_new_user();
drop function public.set_updated_at();
drop function public.current_profile_id();
drop function public.is_member();
drop function public.is_admin();
