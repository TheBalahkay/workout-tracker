-- Routine tags, profile pages, comments on workouts, and a shared resources library.

alter table public.routines add column tags text[] not null default '{}';

alter table public.profiles
  add column bio text check (length(bio) <= 280),
  add column show_split boolean not null default true;

-- ── Comments ──────────────────────────────────────────────────────────────────
-- On a whole workout (session_exercise_id null) or on one lift in it. session_exercise_id has no
-- foreign key on purpose: save_session replaces a session's exercise rows (same ids) on every edit,
-- and a cascade would wipe the conversation.
create table public.comments (
  id                   uuid primary key default gen_random_uuid(),
  author_id            uuid not null references public.profiles (id) on delete cascade,
  session_id           uuid not null references public.sessions (id) on delete cascade,
  session_exercise_id  uuid,
  body                 text not null check (length(trim(body)) between 1 and 500),
  created_at           timestamptz not null default now()
);

create index comments_session_id_idx on public.comments (session_id, created_at);
create index comments_author_id_idx on public.comments (author_id);

alter table public.comments enable row level security;
revoke all on public.comments from anon;

create policy "members read" on public.comments
  for select to authenticated using ((select private.is_member()));
create policy "author writes" on public.comments
  for insert to authenticated with check (author_id = (select private.current_profile_id()));
-- Authors can delete their own comments; workout owners can remove comments on their workouts.
create policy "author or workout owner deletes" on public.comments
  for delete to authenticated using (
    author_id = (select private.current_profile_id())
    or exists (
      select 1 from public.sessions s
      where s.id = comments.session_id and s.profile_id = (select private.current_profile_id())
    )
  );

-- ── Resources ─────────────────────────────────────────────────────────────────
create table public.resources (
  id           uuid primary key default gen_random_uuid(),
  title        text not null check (length(trim(title)) between 1 and 140),
  url          text not null check (url ~ '^https?://'),
  kind         text not null default 'video' check (kind in ('video', 'article', 'program', 'other')),
  tags         text[] not null default '{}',
  description  text check (length(description) <= 500),
  created_by   uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now()
);

create index resources_created_by_idx on public.resources (created_by);

alter table public.resources enable row level security;
revoke all on public.resources from anon;

create policy "members read" on public.resources
  for select to authenticated using ((select private.is_member()));
create policy "admins insert" on public.resources
  for insert to authenticated with check ((select private.is_admin()));
create policy "admins update" on public.resources
  for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admins delete" on public.resources
  for delete to authenticated using ((select private.is_admin()));
