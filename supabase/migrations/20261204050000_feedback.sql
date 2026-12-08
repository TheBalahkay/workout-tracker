-- In-app feedback. Authors submit and see their own; admins see everything and track status while
-- turning items into GitHub issues.
create table public.feedback (
  id           uuid primary key default gen_random_uuid(),
  profile_id   uuid not null references public.profiles (id) on delete cascade,
  kind         text not null default 'idea' check (kind in ('bug', 'idea', 'other')),
  body         text not null check (length(trim(body)) between 1 and 2000),
  context      text check (length(context) <= 200),
  status       text not null default 'new' check (status in ('new', 'planned', 'done', 'wont_do')),
  issue_url    text check (issue_url is null or issue_url ~ '^https://'),
  created_at   timestamptz not null default now()
);

create index feedback_profile_id_idx on public.feedback (profile_id);
create index feedback_status_idx on public.feedback (status, created_at desc);

alter table public.feedback enable row level security;
revoke all on public.feedback from anon;

create policy "author or admin reads" on public.feedback
  for select to authenticated
  using (profile_id = (select private.current_profile_id()) or (select private.is_admin()));
create policy "members submit" on public.feedback
  for insert to authenticated with check (profile_id = (select private.current_profile_id()));
create policy "admins update" on public.feedback
  for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "author or admin deletes" on public.feedback
  for delete to authenticated
  using (profile_id = (select private.current_profile_id()) or (select private.is_admin()));
