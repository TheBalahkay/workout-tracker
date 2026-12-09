-- Crews (v3 step 4): small invite-only groups, each with its own weekly boss and squad combo.
-- A workout counts in every crew you're in. Only signed-in people can be invited, so imported
-- profiles that never signed in never affect a boss's HP. Crews, members and invites are readable by
-- every member (like workouts); writes are limited to the people involved.

create table public.crews (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(btrim(name)) between 1 and 40),
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);

create table public.crew_members (
  crew_id     uuid not null references public.crews (id) on delete cascade,
  profile_id  uuid not null references public.profiles (id) on delete cascade,
  role        text not null default 'member' check (role in ('owner', 'member')),
  joined_at   timestamptz not null default now(),
  primary key (crew_id, profile_id)
);

create unique index crew_members_one_owner on public.crew_members (crew_id) where role = 'owner';
create index crew_members_profile_id_idx on public.crew_members (profile_id);
create index crews_created_by_idx on public.crews (created_by);

create table public.crew_invites (
  crew_id     uuid not null references public.crews (id) on delete cascade,
  profile_id  uuid not null references public.profiles (id) on delete cascade,
  invited_by  uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (crew_id, profile_id)
);

create index crew_invites_profile_id_idx on public.crew_invites (profile_id);
create index crew_invites_invited_by_idx on public.crew_invites (invited_by);

-- ── Helpers (definer, so policies can look at crew_members without recursing) ──
create or replace function private.crew_role(p_crew uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.crew_members
   where crew_id = p_crew and profile_id = (select private.current_profile_id())
$$;

create or replace function private.crew_has_owner(p_crew uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.crew_members where crew_id = p_crew and role = 'owner')
$$;

-- Members may invite a signed-in person who isn't in the crew yet, while seats remain.
-- Pending invites hold a seat, so accepting can never overfill a crew (max 12).
create or replace function private.can_invite(p_crew uuid, p_profile uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select private.crew_role(p_crew)) is not null
     and exists (select 1 from public.profiles where id = p_profile and auth_user_id is not null)
     and not exists (select 1 from public.crew_members where crew_id = p_crew and profile_id = p_profile)
     and (select count(*) from public.crew_members where crew_id = p_crew)
       + (select count(*) from public.crew_invites where crew_id = p_crew) < 12
$$;

-- When the owner leaves, the longest-standing member takes over; the last one out deletes the crew.
create or replace function private.crew_member_left()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_next uuid;
begin
  -- Rows removed by deleting the crew itself need no hand-off.
  if not exists (select 1 from public.crews where id = old.crew_id) then
    return old;
  end if;
  if old.role = 'owner' then
    select profile_id into v_next from public.crew_members
     where crew_id = old.crew_id
     order by joined_at, profile_id
     limit 1;
    if v_next is not null then
      update public.crew_members set role = 'owner' where crew_id = old.crew_id and profile_id = v_next;
    end if;
  end if;
  if not exists (select 1 from public.crew_members where crew_id = old.crew_id) then
    delete from public.crews where id = old.crew_id;
  end if;
  return old;
end;
$$;

revoke execute on function private.crew_role(uuid), private.crew_has_owner(uuid), private.can_invite(uuid, uuid),
  private.crew_member_left() from public, anon, authenticated;
grant execute on function private.crew_role(uuid), private.crew_has_owner(uuid), private.can_invite(uuid, uuid)
  to authenticated;

create trigger crew_member_left
  after delete on public.crew_members
  for each row execute function private.crew_member_left();

-- ── Row-level security ────────────────────────────────────────────────────────
alter table public.crews enable row level security;
alter table public.crew_members enable row level security;
alter table public.crew_invites enable row level security;
revoke all on public.crews, public.crew_members, public.crew_invites from anon;

create policy "members read" on public.crews
  for select to authenticated using ((select private.is_member()));
create policy "creator inserts" on public.crews
  for insert to authenticated with check (created_by = (select private.current_profile_id()));
create policy "owner renames" on public.crews
  for update to authenticated
  using ((select private.crew_role(id)) = 'owner')
  with check ((select private.crew_role(id)) = 'owner');

create policy "members read" on public.crew_members
  for select to authenticated using ((select private.is_member()));
-- Join as the owner of a crew you just created, or as a member with a pending invite.
create policy "self joins" on public.crew_members
  for insert to authenticated
  with check (
    profile_id = (select private.current_profile_id())
    and (
      (role = 'owner'
        and exists (select 1 from public.crews c where c.id = crew_id and c.created_by = (select private.current_profile_id()))
        and not (select private.crew_has_owner(crew_id)))
      or (role = 'member'
        and exists (select 1 from public.crew_invites i
                     where i.crew_id = crew_members.crew_id and i.profile_id = (select private.current_profile_id())))
    )
  );
create policy "leave or owner removes" on public.crew_members
  for delete to authenticated
  using (profile_id = (select private.current_profile_id()) or (select private.crew_role(crew_id)) = 'owner');

create policy "members read" on public.crew_invites
  for select to authenticated using ((select private.is_member()));
create policy "crew member invites" on public.crew_invites
  for insert to authenticated
  with check (invited_by = (select private.current_profile_id()) and (select private.can_invite(crew_id, profile_id)));
create policy "invitee, inviter or owner cancels" on public.crew_invites
  for delete to authenticated
  using (
    profile_id = (select private.current_profile_id())
    or invited_by = (select private.current_profile_id())
    or (select private.crew_role(crew_id)) = 'owner'
  );

-- ── RPCs (security invoker: the policies above still apply) ──────────────────
create or replace function public.create_crew(p_name text)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_profile uuid := private.current_profile_id();
  v_crew    uuid;
begin
  if v_profile is null then
    raise exception 'Only members can start a crew.';
  end if;
  insert into public.crews (name, created_by) values (btrim(p_name), v_profile) returning id into v_crew;
  insert into public.crew_members (crew_id, profile_id, role) values (v_crew, v_profile, 'owner');
  return v_crew;
end;
$$;

create or replace function public.accept_crew_invite(p_crew uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_profile uuid := private.current_profile_id();
begin
  insert into public.crew_members (crew_id, profile_id, role) values (p_crew, v_profile, 'member');
  delete from public.crew_invites where crew_id = p_crew and profile_id = v_profile;
end;
$$;

revoke execute on function public.create_crew(text), public.accept_crew_invite(uuid) from public, anon;
grant execute on function public.create_crew(text), public.accept_crew_invite(uuid) to authenticated;

-- ── Seed: everyone already signed in starts in one crew, owned by the admin ────
do $$
declare
  v_admin uuid := (select id from public.profiles where is_admin and auth_user_id is not null order by created_at limit 1);
  v_crew  uuid;
begin
  if v_admin is null then
    return;
  end if;
  insert into public.crews (name, created_by) values ('The Crew', v_admin) returning id into v_crew;
  insert into public.crew_members (crew_id, profile_id, role)
  select v_crew, id, case when id = v_admin then 'owner' else 'member' end
    from public.profiles
   where auth_user_id is not null;
end;
$$;
