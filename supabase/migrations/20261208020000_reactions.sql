-- One-tap reactions on workouts. One row per person per emoji per workout.
create table public.reactions (
  session_id  uuid not null references public.sessions (id) on delete cascade,
  profile_id  uuid not null references public.profiles (id) on delete cascade,
  emoji       text not null check (emoji in ('fire', 'muscle', 'shield', 'skull')),
  created_at  timestamptz not null default now(),
  primary key (session_id, profile_id, emoji)
);

create index reactions_profile_id_idx on public.reactions (profile_id);

alter table public.reactions enable row level security;
revoke all on public.reactions from anon;

create policy "members read" on public.reactions
  for select to authenticated using ((select private.is_member()));
create policy "owner reacts" on public.reactions
  for insert to authenticated with check (profile_id = (select private.current_profile_id()));
create policy "owner unreacts" on public.reactions
  for delete to authenticated using (profile_id = (select private.current_profile_id()));
