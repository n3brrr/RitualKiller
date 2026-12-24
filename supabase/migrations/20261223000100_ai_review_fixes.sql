-- Fixes from the review of the AI features.

-- Some months have five Mondays: four reports a month left the last week out.
-- Only the shipped default changes; a value chosen by an admin is kept.
update public.ai_feature_limits set per_month = 5
where feature = 'weekly_coach' and per_month = 4;

-- `remaining` now honours every window that ai_reserve checks (hour, day and
-- month, per feature and per user), so the UI does not offer a refused call.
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

-- Blocked users have no usage, so they vanished from the panel and could not be
-- unblocked. They are now always listed next to today's top users.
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
      'calls', (select count(*) from public.ai_usage where created_at >= v_day and status in ('reserved', 'ok')),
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
