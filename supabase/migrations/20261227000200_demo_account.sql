-- Shared demo account. Its password is public, so anyone can call the API as
-- this user: every limit has to be here and not only on the screen.
--
-- There is no demo account until the operator marks one from the SQL editor:
--   update public.profiles set is_demo = true where id = '<user id>';
-- Its password is already public, so never leave it unmarked: to retire it, unmark
-- and delete it in one transaction (supabase/README.md).

alter table public.profiles add column if not exists is_demo boolean not null default false;
alter table public.profiles drop constraint if exists profiles_demo_is_not_admin;
alter table public.profiles add constraint profiles_demo_is_not_admin
  check (not (is_demo and is_admin));

create or replace function public.is_demo(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select is_demo from public.profiles where id = p_user_id), false);
$$;
revoke execute on function public.is_demo(uuid) from public, anon, authenticated;
-- Used inside RLS policies. It tells which account is the demo, which /login
-- already shows.
grant execute on function public.is_demo(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Profile: nobody sets the flag through the API, not even an administrator, and
-- a visitor cannot rename the account or give it another picture.
-- Same function as 20261116000600 plus the is_demo lines.
-- ---------------------------------------------------------------------------
create or replace function public.protect_profile_fields()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if public.is_api_role() then
    new.is_demo := old.is_demo;
    if old.is_demo and (
      new.username is distinct from old.username
      or new.avatar_url is distinct from old.avatar_url
    ) then
      raise exception 'demo_account' using errcode = 'P0001';
    end if;
  end if;
  if public.is_api_role() and not public.is_admin() then
    new.id := old.id;
    new.essence := old.essence;
    new.lifetime_essence := old.lifetime_essence;
    new.is_admin := old.is_admin;
    new.suspended_until := old.suspended_until;
    new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Other people: the demo cannot publish, comment, report, follow or use the
-- AI. Every one of those rules already asks is_suspended().
-- ---------------------------------------------------------------------------
create or replace function public.is_suspended(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select is_demo or coalesce(suspended_until > now(), false)
     from public.profiles where id = p_user_id),
    false
  );
$$;

-- Restrictive: they add to the existing policies instead of replacing them.
drop policy if exists "likes_not_demo" on public.post_likes;
create policy "likes_not_demo" on public.post_likes
  as restrictive for insert to authenticated
  with check (not public.is_demo(auth.uid()));
-- Anyone could fill the error log with invented errors.
drop policy if exists "error_logs_not_demo" on public.error_logs;
create policy "error_logs_not_demo" on public.error_logs
  as restrictive for insert to authenticated
  with check (not public.is_demo(auth.uid()));

-- ---------------------------------------------------------------------------
-- Size: a visitor cannot store so much that the reset takes too long.
-- ---------------------------------------------------------------------------
create or replace function public.limit_demo_rows()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  if not public.is_demo(new.user_id) then
    return new;
  end if;
  -- Parallel requests would not see each other's rows and could pass the cap.
  perform pg_advisory_xact_lock(hashtext('ritualkiller:demo_limit:' || new.user_id));
  execute format('select count(*) from public.%I where user_id = $1', tg_table_name)
    into v_count using new.user_id;
  if v_count >= tg_argv[0]::integer then
    raise exception 'demo_limit' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke execute on function public.limit_demo_rows() from public, anon, authenticated;

drop trigger if exists limit_demo_rows on public.rituals;
create trigger limit_demo_rows before insert on public.rituals
  for each row execute function public.limit_demo_rows('50');
drop trigger if exists limit_demo_rows on public.goals;
create trigger limit_demo_rows before insert on public.goals
  for each row execute function public.limit_demo_rows('50');
-- Only a backup can add thousands of completions at once.
drop trigger if exists limit_demo_rows on public.ritual_logs;
create trigger limit_demo_rows before insert on public.ritual_logs
  for each row when (new.imported) execute function public.limit_demo_rows('1000');

-- ---------------------------------------------------------------------------
-- Credentials: Supabase Auth would let any visitor change the password or the
-- email and keep the account. SECURITY DEFINER because Auth writes with a role
-- that cannot read public.profiles; without it, nobody could change a password.
-- ---------------------------------------------------------------------------
create or replace function public.protect_demo_credentials()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_old jsonb := to_jsonb(old);
  v_new jsonb;
  v_field text;
begin
  if not public.is_demo(old.id) then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if tg_op = 'UPDATE' then
    v_new := to_jsonb(new);
    -- Signing in updates other columns, so only these are checked. Metadata
    -- travels inside the token: a huge one would break it for everybody.
    foreach v_field in array array[
      'email', 'email_change', 'encrypted_password', 'phone', 'phone_change',
      'raw_user_meta_data'
    ] loop
      if v_new -> v_field is distinct from v_old -> v_field then
        raise exception 'demo_account' using errcode = 'P0001';
      end if;
    end loop;
    return new;
  end if;
  raise exception 'demo_account' using errcode = 'P0001';
end;
$$;
revoke execute on function public.protect_demo_credentials() from public, anon, authenticated;

drop trigger if exists protect_demo_credentials on auth.users;
create trigger protect_demo_credentials
  before update or delete on auth.users
  for each row execute function public.protect_demo_credentials();

-- Linking a Google account or a second factor would also give a visitor a way in
-- of their own, or lock the rest out.
create or replace function public.protect_demo_factors()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_demo(new.user_id) then
    raise exception 'demo_account' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke execute on function public.protect_demo_factors() from public, anon, authenticated;

drop trigger if exists protect_demo_factors on auth.identities;
create trigger protect_demo_factors
  before insert on auth.identities
  for each row execute function public.protect_demo_factors();
drop trigger if exists protect_demo_factors on auth.mfa_factors;
create trigger protect_demo_factors
  before insert on auth.mfa_factors
  for each row execute function public.protect_demo_factors();
-- Passkeys: only recent versions of Supabase Auth have this table.
do $$
begin
  if to_regclass('auth.webauthn_credentials') is not null then
    drop trigger if exists protect_demo_factors on auth.webauthn_credentials;
    create trigger protect_demo_factors
      before insert on auth.webauthn_credentials
      for each row execute function public.protect_demo_factors();
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Reset: removes what other visitors left and puts the sample data back.
-- The app calls it after signing in with the demo account.
-- ---------------------------------------------------------------------------
create table if not exists public.demo_resets (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  reset_at timestamptz not null
);
alter table public.demo_resets enable row level security;
revoke all on public.demo_resets from public, anon, authenticated;

create or replace function public.reset_demo_account(p_timezone text, p_locale text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_en constant boolean := coalesce(p_locale = 'en', false);
  v_today date;
  v_start timestamptz;
  v_reading uuid;
  v_exercise uuid;
  v_review uuid;
  v_goal uuid;
begin
  if v_uid is null or not public.is_demo(v_uid) then
    raise exception 'demo_only' using errcode = 'P0001';
  end if;

  -- Before reading the date, or two visitors at once would both reset.
  perform pg_advisory_xact_lock(hashtext('ritualkiller:demo:' || v_uid));
  if exists (
    select 1 from public.demo_resets
    where user_id = v_uid and reset_at > now() - interval '30 minutes'
  ) then
    return false;
  end if;
  insert into public.demo_resets (user_id, reset_at) values (v_uid, now())
  on conflict (user_id) do update set reset_at = excluded.reset_at;

  delete from public.rituals where user_id = v_uid;
  delete from public.goals where user_id = v_uid;
  delete from public.inventory where user_id = v_uid;
  delete from public.active_buffs where user_id = v_uid;
  delete from public.user_achievements where user_id = v_uid;
  update public.user_settings
  set timezone = p_timezone, notifications_enabled = true,
      reminder_time = '20:00', ai_consent_at = null
  where user_id = v_uid;
  update public.profiles
  set essence = 0, lifetime_essence = 0, locale = case when v_en then 'en' else 'es' end
  where id = v_uid;

  v_today := public.user_today(v_uid);
  v_start := (v_today - 56)::timestamp at time zone p_timezone;

  insert into public.rituals (user_id, title, description, difficulty, frequency, essence_reward, created_at)
  values (
    v_uid,
    case when v_en then 'Read for 20 minutes' else 'Leer 20 minutos' end,
    case when v_en then 'Before going to sleep.' else 'Antes de dormir.' end,
    'novice', 'daily', public.ritual_base_reward('novice', 'daily'), v_start
  ) returning id into v_reading;
  insert into public.rituals (user_id, title, description, difficulty, frequency, essence_reward, created_at)
  values (
    v_uid,
    case when v_en then 'Exercise' else 'Hacer ejercicio' end,
    case when v_en then 'Half an hour is enough.' else 'Con media hora basta.' end,
    'adept', 'daily', public.ritual_base_reward('adept', 'daily'), v_start
  ) returning id into v_exercise;
  insert into public.rituals (user_id, title, description, difficulty, frequency, essence_reward, created_at)
  values (
    v_uid,
    case when v_en then 'Plan the week' else 'Planificar la semana' end,
    '',
    'novice', 'weekly', public.ritual_base_reward('novice', 'weekly'), v_start
  ) returning id into v_review;

  -- Seven weeks with some gaps. Today stays open, so there is something to try.
  insert into public.ritual_logs (ritual_id, user_id, date, essence_gained)
  select r.id, v_uid, v_today - d, r.essence_reward
  from generate_series(1, 49) as d
  join public.rituals r on r.id = v_reading and (d <= 12 or d % 6 <> 1)
    or r.id = v_exercise and (d <= 4 or d % 3 <> 2)
    or r.id = v_review and d % 7 = 0
  order by d desc;
  perform public.refresh_ritual_streak(id) from public.rituals where user_id = v_uid;
  update public.profiles set essence = lifetime_essence where id = v_uid;

  insert into public.goals (user_id, title, target_date, target_value, created_at)
  values (
    v_uid,
    case when v_en then 'Read on 60 days' else 'Leer 60 días' end,
    v_today + 30, 60, v_start
  ) returning id into v_goal;
  insert into public.goal_rituals (goal_id, ritual_id) values (v_goal, v_reading);

  -- At the end: the history above unlocks achievements, which notify.
  delete from public.notifications where user_id = v_uid;
  return true;
end;
$$;
revoke execute on function public.reset_demo_account(text, text) from public, anon, authenticated;
grant execute on function public.reset_demo_account(text, text) to authenticated;
