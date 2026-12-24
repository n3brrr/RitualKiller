-- Strict limits for server-side AI calls (Edge Function `ai-assist`).
--
-- * ai_config / ai_feature_limits: kill switch, global cap and per-feature limits.
--   RLS enabled with no policies: only SECURITY DEFINER functions touch them.
-- * ai_reserve / ai_complete: atomic quota reservation. Executable ONLY by
--   service_role: the Edge Function verifies the JWT and passes the user id.
-- * ai_status / set_ai_consent: what the signed-in user may see and change.
-- Hard ceilings live in the function body (`least`), so a wrong value in the
-- config tables can never exceed them.

-- Consent -------------------------------------------------------------------
alter table public.user_settings add column if not exists ai_consent_at timestamptz;

create table if not exists public.ai_blocks (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.ai_blocks enable row level security;

-- Configuration -------------------------------------------------------------
create table if not exists public.ai_config (
  id boolean primary key default true check (id),
  enabled boolean not null default false,
  global_daily_calls integer not null default 300 check (global_daily_calls >= 0),
  user_hourly integer not null default 5 check (user_hourly >= 0),
  user_daily integer not null default 10 check (user_daily >= 0),
  user_monthly integer not null default 80 check (user_monthly >= 0),
  user_daily_tokens integer not null default 12000 check (user_daily_tokens >= 0),
  min_account_age_hours integer not null default 24 check (min_account_age_hours >= 0),
  updated_at timestamptz not null default now()
);
alter table public.ai_config enable row level security;
insert into public.ai_config (id) values (true) on conflict (id) do nothing;

create table if not exists public.ai_feature_limits (
  feature text primary key,
  enabled boolean not null default true,
  per_hour integer not null check (per_hour >= 0),
  per_day integer not null check (per_day >= 0),
  per_month integer not null check (per_month >= 0),
  max_output_tokens integer not null check (max_output_tokens between 1 and 2048)
);
alter table public.ai_feature_limits enable row level security;
insert into public.ai_feature_limits (feature, per_hour, per_day, per_month, max_output_tokens) values
  ('suggest_rituals', 2, 4, 30, 600),
  ('quick_add', 4, 8, 60, 200),
  ('goal_plan', 1, 2, 10, 800),
  ('weekly_coach', 1, 1, 4, 500)
on conflict (feature) do nothing;

-- Usage log -----------------------------------------------------------------
alter table public.ai_usage
  add column if not exists feature text not null default 'suggest_rituals' references public.ai_feature_limits (feature),
  add column if not exists model text,
  add column if not exists status text not null default 'reserved' check (status in ('reserved', 'ok', 'failed')),
  add column if not exists tokens_in integer check (tokens_in >= 0),
  add column if not exists tokens_out integer check (tokens_out >= 0),
  add column if not exists latency_ms integer check (latency_ms >= 0),
  add column if not exists completed_at timestamptz;
alter table public.ai_usage alter column feature drop default;

create index if not exists ai_usage_created_idx on public.ai_usage (created_at);
create index if not exists ai_usage_user_feature_idx on public.ai_usage (user_id, feature, created_at desc);

-- Retire the old, racy quota function ---------------------------------------
drop function if exists public.consume_ai_quota(integer);

-- Eligibility (internal) ----------------------------------------------------
create or replace function public.ai_ineligible_reason(p_user uuid)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_min_age integer;
begin
  select min_account_age_hours into v_min_age from public.ai_config where id;
  if not exists (select 1 from public.profiles where id = p_user) then
    return 'no_profile';
  end if;
  if exists (select 1 from public.ai_blocks where user_id = p_user) then
    return 'blocked';
  end if;
  if public.is_suspended(p_user) then
    return 'suspended';
  end if;
  if not exists (select 1 from public.user_settings where user_id = p_user and ai_consent_at is not null) then
    return 'no_consent';
  end if;
  if not exists (select 1 from auth.users where id = p_user and email_confirmed_at is not null) then
    return 'email_unconfirmed';
  end if;
  if not exists (
    select 1 from public.profiles
    where id = p_user and created_at <= now() - make_interval(hours => v_min_age)
  ) then
    return 'account_too_new';
  end if;
  return null;
end;
$$;
revoke execute on function public.ai_ineligible_reason(uuid) from public, anon, authenticated;

-- Atomic reservation --------------------------------------------------------
create or replace function public.ai_reserve(p_user uuid, p_feature text)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  c public.ai_config%rowtype;
  f public.ai_feature_limits%rowtype;
  v_day timestamptz := date_trunc('day', now() at time zone 'utc') at time zone 'utc';
  v_month timestamptz := date_trunc('month', now() at time zone 'utc') at time zone 'utc';
  v_counted constant text[] := array['reserved', 'ok'];
  v_id bigint;
begin
  if p_user is null then
    raise exception 'ai_not_eligible';
  end if;

  -- One lock for every reservation: the global cap and the per-user limits
  -- are then exact even with concurrent requests. The work below is tiny.
  perform pg_advisory_xact_lock(hashtext('ritualkiller:ai_reserve'));

  select * into c from public.ai_config where id;
  if not found or not c.enabled then
    raise exception 'ai_disabled';
  end if;

  select * into f from public.ai_feature_limits where feature = p_feature;
  if not found or not f.enabled then
    raise exception 'ai_disabled';
  end if;

  if public.ai_ineligible_reason(p_user) is not null then
    raise exception 'ai_not_eligible';
  end if;

  delete from public.ai_usage where created_at < now() - interval '35 days';

  if (
    select count(*) from public.ai_usage
    where created_at >= v_day and status = any (v_counted)
  ) >= least(c.global_daily_calls, 2000) then
    raise exception 'ai_budget_exhausted';
  end if;

  -- Failed calls do not use the daily quota, but a loop of failures is capped.
  if (
    select count(*) from public.ai_usage
    where user_id = p_user and status = 'failed' and created_at > now() - interval '1 hour'
  ) >= 5 then
    raise exception 'quota_exceeded';
  end if;

  -- Per user, all features.
  if (
    select count(*) from public.ai_usage
    where user_id = p_user and status = any (v_counted) and created_at > now() - interval '1 hour'
  ) >= least(c.user_hourly, 20)
  or (
    select count(*) from public.ai_usage
    where user_id = p_user and status = any (v_counted) and created_at >= v_day
  ) >= least(c.user_daily, 50)
  or (
    select count(*) from public.ai_usage
    where user_id = p_user and status = any (v_counted) and created_at >= v_month
  ) >= least(c.user_monthly, 500)
  or (
    select coalesce(sum(coalesce(tokens_in, 0) + coalesce(tokens_out, 0)), 0) from public.ai_usage
    where user_id = p_user and status = 'ok' and created_at >= v_day
  ) >= least(c.user_daily_tokens, 100000) then
    raise exception 'quota_exceeded';
  end if;

  -- Per user and feature.
  if (
    select count(*) from public.ai_usage
    where user_id = p_user and feature = p_feature and status = any (v_counted)
      and created_at > now() - interval '1 hour'
  ) >= least(f.per_hour, 10)
  or (
    select count(*) from public.ai_usage
    where user_id = p_user and feature = p_feature and status = any (v_counted)
      and created_at >= v_day
  ) >= least(f.per_day, 30)
  or (
    select count(*) from public.ai_usage
    where user_id = p_user and feature = p_feature and status = any (v_counted)
      and created_at >= v_month
  ) >= least(f.per_month, 300) then
    raise exception 'quota_exceeded';
  end if;

  insert into public.ai_usage (user_id, feature) values (p_user, p_feature)
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.ai_complete(
  p_usage_id bigint,
  p_status text,
  p_model text,
  p_tokens_in integer,
  p_tokens_out integer,
  p_latency_ms integer
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_status not in ('ok', 'failed') then
    raise exception 'invalid status';
  end if;
  update public.ai_usage
  set status = p_status,
      model = left(p_model, 80),
      tokens_in = least(greatest(coalesce(p_tokens_in, 0), 0), 1000000),
      tokens_out = least(greatest(coalesce(p_tokens_out, 0), 0), 1000000),
      latency_ms = least(greatest(coalesce(p_latency_ms, 0), 0), 600000),
      completed_at = now()
  where id = p_usage_id and status = 'reserved';
end;
$$;

revoke execute on function public.ai_reserve(uuid, text) from public, anon, authenticated;
revoke execute on function public.ai_complete(bigint, text, text, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.ai_reserve(uuid, text) to service_role;
grant execute on function public.ai_complete(bigint, text, text, integer, integer, integer) to service_role;

-- What the signed-in user can see ---------------------------------------------
create or replace function public.ai_status()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  c public.ai_config%rowtype;
  v_day timestamptz := date_trunc('day', now() at time zone 'utc') at time zone 'utc';
  v_reason text;
  v_features jsonb;
  v_used integer;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  select * into c from public.ai_config where id;
  v_reason := public.ai_ineligible_reason(auth.uid());
  select count(*) into v_used from public.ai_usage
    where user_id = auth.uid() and status in ('reserved', 'ok') and created_at >= v_day;

  select coalesce(jsonb_object_agg(l.feature, jsonb_build_object(
    'limit', least(l.per_day, 30),
    'remaining', greatest(least(l.per_day, 30) - (
      select count(*) from public.ai_usage u
      where u.user_id = auth.uid() and u.feature = l.feature
        and u.status in ('reserved', 'ok') and u.created_at >= v_day
    ), 0)
  )), '{}'::jsonb) into v_features
  from public.ai_feature_limits l where l.enabled;

  return jsonb_build_object(
    'enabled', coalesce(c.enabled, false),
    'consent', exists (select 1 from public.user_settings where user_id = auth.uid() and ai_consent_at is not null),
    'eligible', coalesce(c.enabled, false) and v_reason is null,
    'reason', v_reason,
    'daily_limit', least(coalesce(c.user_daily, 0), 50),
    'daily_remaining', greatest(least(coalesce(c.user_daily, 0), 50) - v_used, 0),
    'features', v_features
  );
end;
$$;

create or replace function public.set_ai_consent(p_enabled boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  update public.user_settings
  set ai_consent_at = case when p_enabled then now() else null end
  where user_id = auth.uid();
end;
$$;

revoke execute on function public.ai_status() from public, anon;
revoke execute on function public.set_ai_consent(boolean) from public, anon;
grant execute on function public.ai_status() to authenticated;
grant execute on function public.set_ai_consent(boolean) to authenticated;
