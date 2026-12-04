-- Let admins manage the invite list from the app (More → Invite friends) instead of the dashboard.
-- Everyone else still cannot read or change it.

alter table public.members add column invited_by uuid references public.profiles (id) on delete set null;
create index members_invited_by_idx on public.members (invited_by);

create policy "admins read" on public.members
  for select to authenticated using ((select private.is_admin()));
create policy "admins invite" on public.members
  for insert to authenticated with check ((select private.is_admin()));
create policy "admins remove" on public.members
  for delete to authenticated using ((select private.is_admin()));
