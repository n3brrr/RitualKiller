-- Closes ways around the existing rules through direct API calls. Run it as the
-- role that owns the schema (postgres): the default privileges are per role.

-- ---------------------------------------------------------------------------
-- Profiles are created by handle_new_user() and deleted with the auth user.
-- The update trigger protects is_admin and essence, but deleting the row and
-- inserting it again skipped it. The app never does either through the API.
-- ---------------------------------------------------------------------------
drop policy if exists "profiles_insert_self" on public.profiles;
drop policy if exists "profiles_delete_self_or_admin" on public.profiles;

-- ---------------------------------------------------------------------------
-- Views are read-only. Supabase grants every privilege on new relations to the
-- API roles, and public_profiles runs with its owner's rights, so a write
-- through it skipped the RLS of profiles.
-- ---------------------------------------------------------------------------
revoke insert, update, delete, truncate, references, trigger
  on public.public_profiles, public.rituals_with_streak,
     public.goals_with_progress, public.report_details
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- SEC-17 again: a per-schema default cannot remove the built-in EXECUTE grant
-- to PUBLIC, so functions created after 20261116000200 were still callable
-- without a session. The default has to be changed for the whole role.
-- ---------------------------------------------------------------------------
alter default privileges revoke execute on functions from public;
revoke execute on all functions in schema public from public, anon;

-- Used inside RLS policies, so every API role must be able to evaluate them.
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.is_api_role() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- SEC-15 again: the limits count rows by created_at, which the client could
-- send or change. The server now sets it. Same function as in 20261116000200
-- plus the created_at line.
-- ---------------------------------------------------------------------------
create or replace function public.enforce_rate_limit()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_user uuid;
  v_count integer;
begin
  if not public.is_api_role() then
    return new;
  end if;
  new.created_at := now();
  if public.is_admin() then
    return new;
  end if;

  v_user := (to_jsonb(new) ->> tg_argv[0])::uuid;
  execute format(
    'select count(*) from %I.%I where %I = $1 and created_at > now() - $2::interval',
    tg_table_schema, tg_table_name, tg_argv[0]
  ) into v_count using v_user, tg_argv[2];

  if v_count >= tg_argv[1]::integer then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- Posts are the only rate-limited rows that their author can update.
create or replace function public.keep_post_date()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if public.is_api_role() then
    new.created_at := old.created_at;
  end if;
  return new;
end;
$$;
revoke execute on function public.keep_post_date() from public, anon, authenticated;

drop trigger if exists keep_post_date on public.posts;
create trigger keep_post_date
  before update on public.posts
  for each row execute function public.keep_post_date();

-- ---------------------------------------------------------------------------
-- A suspended user cannot publish by editing an old post either.
-- ---------------------------------------------------------------------------
drop policy if exists "posts_update_own_or_admin" on public.posts;
create policy "posts_update_own_or_admin" on public.posts
  for update using (user_id = auth.uid() or public.is_admin())
  with check (
    public.is_admin()
    or (
      user_id = auth.uid()
      and is_system = false
      and not public.is_suspended(auth.uid())
    )
  );

-- ---------------------------------------------------------------------------
-- COD-09 again: imported history never counts for streaks. The rewrite in
-- 20261118000100 lost that filter. Same function plus `not imported`.
-- Stored best_streak values and achievements are left as they are.
-- ---------------------------------------------------------------------------
create or replace function public.compute_streak(p_ritual_id uuid, p_today date)
returns integer
language plpgsql
stable
set search_path = public
as $$
declare
  v_frequency text;
  v_step integer;
  v_current date;
  v_top date;
  v_count integer;
begin
  select frequency into v_frequency from public.rituals where id = p_ritual_id;
  if not found then
    return 0;
  end if;
  v_step := case when v_frequency = 'weekly' then 7 else 1 end;
  v_current := public.ritual_period_start(v_frequency, p_today);

  with periods as (
    select distinct public.ritual_period_start(v_frequency, date) as period
    from public.ritual_logs
    where ritual_id = p_ritual_id and date <= p_today and not imported
  ),
  ranked as (
    select period, row_number() over (order by period desc) as position
    from periods
  ),
  top as (
    select max(period) as period from periods
  )
  select (select period from top),
         count(*) filter (
           where r.period = (select period from top) - ((r.position - 1) * v_step)::integer
         )
    into v_top, v_count
  from ranked r;

  -- The newest period must be the current one, or the previous one (still open).
  if v_top is null or v_top < v_current - v_step then
    return 0;
  end if;
  return coalesce(v_count, 0);
end;
$$;
