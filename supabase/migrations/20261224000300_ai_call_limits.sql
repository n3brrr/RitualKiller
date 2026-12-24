-- The global daily cap now counts every call to Google. It counted the rows of
-- ai_usage that ended well, so failed calls, extra attempts of the fallback chain
-- and deleted accounts did not use it.
--
-- Apply this before deploying the matching `ai-assist`: the new function sends
-- p_attempts. The previous one keeps working, because it has a default.

-- One row per UTC day. Only SECURITY DEFINER functions touch it.
create table if not exists public.ai_daily_calls (
  day date primary key,
  calls integer not null default 0 check (calls >= 0),
  alerted boolean not null default false
);
alter table public.ai_daily_calls enable row level security;
revoke all on public.ai_daily_calls from public, anon, authenticated;

insert into public.ai_daily_calls (day, calls)
select (now() at time zone 'utc')::date, count(*)
from public.ai_usage
where created_at >= date_trunc('day', now() at time zone 'utc') at time zone 'utc'
on conflict (day) do nothing;

-- Alert at 80% of the cap, once a day. The flag lives next to the counter:
-- error_logs can be written by users, who could silence the alert.
drop trigger if exists ai_usage_budget_alert on public.ai_usage;
drop function if exists public.ai_budget_alert();

create or replace function public.ai_daily_calls_alert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cap integer;
begin
  select least(global_daily_calls, 2000) into v_cap from public.ai_config where id;
  if not new.alerted and coalesce(v_cap, 0) > 0 and new.calls >= ceil(v_cap * 0.8) then
    new.alerted := true;
    insert into public.error_logs (message, context)
    values ('ai_budget_80_percent', jsonb_build_object('cap', v_cap));
  end if;
  return new;
end;
$$;
revoke execute on function public.ai_daily_calls_alert() from public, anon, authenticated;

drop trigger if exists ai_daily_calls_alert on public.ai_daily_calls;
create trigger ai_daily_calls_alert
  before insert or update of calls on public.ai_daily_calls
  for each row execute function public.ai_daily_calls_alert();

-- Same function plus the counter and a daily limit of failures per user.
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
  v_today date := (now() at time zone 'utc')::date;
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
  delete from public.ai_daily_calls where day < v_today - 35;

  if coalesce((select calls from public.ai_daily_calls where day = v_today), 0)
     >= least(c.global_daily_calls, 2000) then
    raise exception 'ai_budget_exhausted';
  end if;

  -- Failed calls do not use the user's quota, but they reach Google, so one
  -- user cannot spend the global cap on them.
  if (
    select count(*) from public.ai_usage
    where user_id = p_user and status = 'failed' and created_at > now() - interval '1 hour'
  ) >= 5
  or (
    select count(*) from public.ai_usage
    where user_id = p_user and status = 'failed' and created_at >= v_day
  ) >= 10 then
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

  update public.ai_daily_calls set calls = calls + 1 where day = v_today;
  if not found then
    insert into public.ai_daily_calls (day, calls) values (v_today, 1);
  end if;

  insert into public.ai_usage (user_id, feature) values (p_user, p_feature)
  returning id into v_id;
  return v_id;
end;
$$;

-- A request can try up to three models: ai_reserve counts the first attempt and
-- the rest are added here, once, to the day of the reservation.
drop function if exists public.ai_complete(bigint, text, text, integer, integer, integer);
create or replace function public.ai_complete(
  p_usage_id bigint,
  p_status text,
  p_model text,
  p_tokens_in integer,
  p_tokens_out integer,
  p_latency_ms integer,
  p_attempts integer default 1
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_extra constant integer := least(greatest(coalesce(p_attempts, 1), 1), 3) - 1;
  v_reserved_at timestamptz;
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
  where id = p_usage_id and status = 'reserved'
  returning created_at into v_reserved_at;

  if v_reserved_at is not null and v_extra > 0 then
    update public.ai_daily_calls set calls = calls + v_extra
    where day = (v_reserved_at at time zone 'utc')::date;
  end if;
end;
$$;
revoke execute on function public.ai_complete(bigint, text, text, integer, integer, integer, integer)
  from public, anon, authenticated;
grant execute on function public.ai_complete(bigint, text, text, integer, integer, integer, integer)
  to service_role;

-- `remaining` also honours the token and failure limits of the user.
create or replace function public.ai_status()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  c public.ai_config%rowtype;
  v_hour timestamptz := now() - interval '1 hour';
  v_day timestamptz := date_trunc('day', now() at time zone 'utc') at time zone 'utc';
  v_month timestamptz := date_trunc('month', now() at time zone 'utc') at time zone 'utc';
  v_reason text;
  v_features jsonb;
  v_day_left integer;
  v_user_left integer;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  select * into c from public.ai_config where id;
  v_reason := public.ai_ineligible_reason(auth.uid());

  select
    greatest(least(coalesce(c.user_daily, 0), 50) - count(*) filter (where created_at >= v_day), 0),
    greatest(least(
      least(coalesce(c.user_hourly, 0), 20) - count(*) filter (where created_at > v_hour),
      least(coalesce(c.user_daily, 0), 50) - count(*) filter (where created_at >= v_day),
      least(coalesce(c.user_monthly, 0), 500) - count(*) filter (where created_at >= v_month)
    ), 0)
  into v_day_left, v_user_left
  from public.ai_usage
  where user_id = auth.uid() and status in ('reserved', 'ok');

  -- The other limits of ai_reserve that belong to the user. The global cap is
  -- not included: it is not their quota and has its own error.
  if (
    select coalesce(sum(coalesce(tokens_in, 0) + coalesce(tokens_out, 0)), 0) from public.ai_usage
    where user_id = auth.uid() and status = 'ok' and created_at >= v_day
  ) >= least(coalesce(c.user_daily_tokens, 0), 100000) then
    v_day_left := 0;
    v_user_left := 0;
  elsif (
    select count(*) from public.ai_usage
    where user_id = auth.uid() and status = 'failed' and created_at >= v_day
  ) >= 10 then
    v_day_left := 0;
    v_user_left := 0;
  elsif (
    select count(*) from public.ai_usage
    where user_id = auth.uid() and status = 'failed' and created_at > v_hour
  ) >= 5 then
    v_user_left := 0;
  end if;

  select coalesce(jsonb_object_agg(l.feature, jsonb_build_object(
    'limit', least(l.per_day, 30),
    'remaining', greatest(least(
      v_user_left,
      least(l.per_hour, 10) - u.in_hour,
      least(l.per_day, 30) - u.in_day,
      least(l.per_month, 300) - u.in_month
    ), 0)
  )), '{}'::jsonb) into v_features
  from public.ai_feature_limits l
  cross join lateral (
    select
      count(*) filter (where created_at > v_hour) as in_hour,
      count(*) filter (where created_at >= v_day) as in_day,
      count(*) filter (where created_at >= v_month) as in_month
    from public.ai_usage
    where user_id = auth.uid() and feature = l.feature and status in ('reserved', 'ok')
  ) u
  where l.enabled;

  return jsonb_build_object(
    'enabled', coalesce(c.enabled, false),
    'consent', exists (select 1 from public.user_settings where user_id = auth.uid() and ai_consent_at is not null),
    'eligible', coalesce(c.enabled, false) and v_reason is null,
    'reason', v_reason,
    'daily_limit', least(coalesce(c.user_daily, 0), 50),
    'daily_remaining', v_day_left,
    'features', v_features
  );
end;
$$;

-- `today.calls` shows the counter that the cap uses.
create or replace function public.admin_ai_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_day timestamptz := date_trunc('day', now() at time zone 'utc') at time zone 'utc';
  v_month timestamptz := date_trunc('month', now() at time zone 'utc') at time zone 'utc';
begin
  if not public.is_admin() then
    raise exception 'forbidden';
  end if;
  return jsonb_build_object(
    'config', (select to_jsonb(c) - 'id' from public.ai_config c where c.id),
    'today', jsonb_build_object(
      'calls', coalesce((select calls from public.ai_daily_calls where day = (now() at time zone 'utc')::date), 0),
      'failed', (select count(*) from public.ai_usage where created_at >= v_day and status = 'failed'),
      'tokens', (select coalesce(sum(coalesce(tokens_in, 0) + coalesce(tokens_out, 0)), 0) from public.ai_usage where created_at >= v_day and status = 'ok')
    ),
    'month', jsonb_build_object(
      'calls', (select count(*) from public.ai_usage where created_at >= v_month and status in ('reserved', 'ok')),
      'tokens', (select coalesce(sum(coalesce(tokens_in, 0) + coalesce(tokens_out, 0)), 0) from public.ai_usage where created_at >= v_month and status = 'ok')
    ),
    'byFeature', coalesce((
      select jsonb_agg(jsonb_build_object('feature', feature, 'calls', calls) order by calls desc)
      from (select feature, count(*) as calls from public.ai_usage
            where created_at >= v_day and status in ('reserved', 'ok') group by feature) f
    ), '[]'::jsonb),
    'byModel', coalesce((
      select jsonb_agg(jsonb_build_object('model', model, 'calls', calls) order by calls desc)
      from (select coalesce(model, '-') as model, count(*) as calls from public.ai_usage
            where created_at >= v_day and status = 'ok' group by 1) m
    ), '[]'::jsonb),
    'topUsers', coalesce((
      select jsonb_agg(jsonb_build_object('userId', user_id, 'username', username, 'calls', calls, 'blocked', blocked) order by calls desc, username)
      from (
        (select u.user_id, p.username, count(*) as calls,
                exists (select 1 from public.ai_blocks b where b.user_id = u.user_id) as blocked
         from public.ai_usage u join public.profiles p on p.id = u.user_id
         where u.created_at >= v_day and u.status in ('reserved', 'ok')
         group by u.user_id, p.username order by count(*) desc limit 10)
        union
        (select b.user_id, p.username,
                (select count(*) from public.ai_usage u
                 where u.user_id = b.user_id and u.created_at >= v_day and u.status in ('reserved', 'ok')) as calls,
                true as blocked
         from public.ai_blocks b join public.profiles p on p.id = b.user_id
         order by b.created_at desc limit 100)
      ) t
    ), '[]'::jsonb),
    'features', coalesce((
      select jsonb_agg(to_jsonb(l) order by l.feature) from public.ai_feature_limits l
    ), '[]'::jsonb)
  );
end;
$$;
