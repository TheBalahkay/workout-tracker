-- Shareable invite links: an admin makes a link (expires, limited uses, revocable) and friends sign
-- themselves up with it, no per-email whitelisting. Joining via a link adds the email to `members`,
-- so everything downstream (RLS, profile linking) works exactly as for a hand-added invite.
--
-- Two ways a link is redeemed:
--  * Email-code sign-up: the client passes the code as user metadata (`invite_code`), and
--    handle_new_user() redeems it while creating the account.
--  * Google sign-up: OAuth can't carry metadata, so an uninvited Google account is created WITHOUT a
--    profile (it can't read anything: every policy needs a profile). The app then calls
--    redeem_invite(code), which creates the profile. Email sign-ups without an invite are still
--    rejected outright, so nobody can make the app send codes to random addresses.

create table public.invite_links (
  code        text primary key check (code ~ '^[A-Za-z0-9]{10,40}$'),
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  max_uses    integer not null check (max_uses between 1 and 50),
  uses        integer not null default 0 check (uses >= 0),
  revoked_at  timestamptz
);

create index invite_links_created_by_idx on public.invite_links (created_by);

alter table public.invite_links enable row level security;
revoke all on public.invite_links from anon;

create policy "admins read" on public.invite_links
  for select to authenticated using ((select private.is_admin()));
create policy "admins create" on public.invite_links
  for insert to authenticated
  with check ((select private.is_admin()) and created_by = (select private.current_profile_id()) and uses = 0);
create policy "admins revoke" on public.invite_links
  for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- Uses one seat on a live link and puts the email on the invite list. True if the link was valid.
create or replace function private.use_invite(p_code text, p_email text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text;
begin
  update public.invite_links
     set uses = uses + 1
   where code = p_code and revoked_at is null and expires_at > now() and uses < max_uses
  returning code into v_code;
  if v_code is null then
    return false;
  end if;
  insert into public.members (email, invited_by)
  select p_email, created_by from public.invite_links where code = v_code
  on conflict (email) do nothing;
  return true;
end;
$$;

-- Links (or creates) the profile for an auth user whose email is on the invite list.
create or replace function private.attach_profile(p_user uuid, p_email text, p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile uuid;
begin
  update public.profiles set auth_user_id = p_user
   where email = p_email and auth_user_id is null
  returning id into v_profile;
  if v_profile is null then
    insert into public.profiles (auth_user_id, email, display_name)
    values (p_user, p_email, coalesce(nullif(p_name, ''), split_part(p_email, '@', 1)))
    returning id into v_profile;
  end if;
  return v_profile;
end;
$$;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(new.email);
  v_code  text := new.raw_user_meta_data ->> 'invite_code';
begin
  if not exists (select 1 from public.members where email = v_email)
     and not (v_code is not null and private.use_invite(v_code, v_email)) then
    -- Google accounts may redeem a link right after signing in; email sign-ups need the invite now.
    if coalesce(new.raw_app_meta_data ->> 'provider', 'email') = 'email' then
      raise exception 'Iron is invite-only and % is not on the list yet.', v_email;
    end if;
    return new;
  end if;

  perform private.attach_profile(new.id, v_email, new.raw_user_meta_data ->> 'full_name');
  return new;
end;
$$;

-- Called by a signed-in account that has no profile yet (a Google sign-up), with the link's code.
create or replace function private.redeem_invite(p_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user  uuid := (select auth.uid());
  v_email text;
  v_name  text;
begin
  if v_user is null then
    raise exception 'Sign in first.';
  end if;
  if exists (select 1 from public.profiles where auth_user_id = v_user) then
    return (select id from public.profiles where auth_user_id = v_user);
  end if;
  select lower(email), raw_user_meta_data ->> 'full_name' into v_email, v_name from auth.users where id = v_user;
  if not exists (select 1 from public.members where email = v_email) and not private.use_invite(p_code, v_email) then
    raise exception 'That invite link has expired, been used up, or was turned off.';
  end if;
  return private.attach_profile(v_user, v_email, v_name);
end;
$$;

revoke execute on function private.use_invite(text, text), private.attach_profile(uuid, text, text),
  private.handle_new_user(), private.redeem_invite(text) from public, anon, authenticated;
grant execute on function private.redeem_invite(text) to authenticated;

create or replace function public.redeem_invite(p_code text)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.redeem_invite(p_code)
$$;

revoke execute on function public.redeem_invite(text) from public, anon;
grant execute on function public.redeem_invite(text) to authenticated;
