-- Recovery shields: a week that neither breaks nor extends a streak. Group-readable (streaks are
-- shared); the rehab logs that earn a shield stay private, so the shield row only records the week.
create table public.streak_shields (
  profile_id  uuid not null references public.profiles (id) on delete cascade,
  week_start  date not null check (extract(isodow from week_start) = 1),
  reason      text not null default 'recovery' check (reason in ('recovery', 'deload')),
  created_at  timestamptz not null default now(),
  primary key (profile_id, week_start)
);

alter table public.streak_shields enable row level security;
revoke all on public.streak_shields from anon;

create policy "members read" on public.streak_shields
  for select to authenticated using ((select private.is_member()));
create policy "owner inserts" on public.streak_shields
  for insert to authenticated with check (profile_id = (select private.current_profile_id()));
create policy "owner deletes" on public.streak_shields
  for delete to authenticated using (profile_id = (select private.current_profile_id()));
