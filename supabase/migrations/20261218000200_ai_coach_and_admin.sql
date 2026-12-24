-- Weekly AI coach storage and context, plus admin controls for AI.

-- Weekly reports --------------------------------------------------------------
create table if not exists public.ai_coach_reports (
  user_id uuid not null references public.profiles (id) on delete cascade,
  week_start date not null,
  feature text not null default 'weekly_coach',
  content jsonb not null,
  created_at timestamptz not null default now(),
  primary key (user_id, week_start, feature)
);
alter table public.ai_coach_reports enable row level security;
create policy "ai_coach_reports_select_own" on public.ai_coach_reports
  for select using (user_id = auth.uid());
-- No insert/update/delete policies: only service_role (Edge Function) writes.

-- Monday of the current week (UTC), the key of a weekly report.
create or replace function public.ai_coach_week()
returns date
language sql
stable
set search_path = public
as $$
  select date_trunc('week', now() at time zone 'utc')::date;
$$;

-- Numbers only (no titles, names or free text) describing the last 7 days and
-- the 7 before, in the user's own time zone. Rituals are identified by `n`.
create or replace function public.ai_coach_context(p_user uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_tz text;
  v_today date;
  v_result jsonb;
begin
  select coalesce(timezone, 'UTC') into v_tz from public.user_settings where user_id = p_user;
  v_today := (now() at time zone coalesce(v_tz, 'UTC'))::date;

  with active as (
    select r.id, r.difficulty, r.frequency,
           row_number() over (order by r.created_at, r.id) as n
    from public.rituals r
    where r.user_id = p_user and r.archived_at is null
    order by r.created_at, r.id
    limit 10
  ),
  logs as (
    select l.ritual_id, l.date
    from public.ritual_logs l
    where l.user_id = p_user and l.date > v_today - 14 and l.date <= v_today
  ),
  per_ritual as (
    select a.n, a.difficulty, a.frequency,
      count(*) filter (where lg.date > v_today - 7) as done_this,
      count(*) filter (where lg.date <= v_today - 7) as done_last
    from active a
    left join logs lg on lg.ritual_id = a.id
    group by a.n, a.difficulty, a.frequency
  ),
  weekday as (
    select extract(isodow from date)::int as dow, count(*) as c
    from logs where date > v_today - 7
    group by 1 order by 2 desc, 1 limit 1
  )
  select jsonb_build_object(
    'completionsThisWeek', (select count(*) from logs where date > v_today - 7),
    'completionsLastWeek', (select count(*) from logs where date <= v_today - 7),
    'activeRituals', (select count(*) from public.rituals where user_id = p_user and archived_at is null),
    'bestWeekday', (select dow from weekday),
    'rituals', coalesce((
      select jsonb_agg(jsonb_build_object(
        'n', n, 'difficulty', difficulty, 'frequency', frequency,
        'doneThisWeek', done_this,
        'expectedThisWeek', case when frequency = 'daily' then 7 else 1 end,
        'doneLastWeek', done_last
      ) order by n) from per_ritual
    ), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

revoke execute on function public.ai_coach_context(uuid) from public, anon, authenticated;
grant execute on function public.ai_coach_context(uuid) to service_role;
revoke execute on function public.ai_coach_week() from public, anon;
grant execute on function public.ai_coach_week() to authenticated, service_role;

-- Alert when the global daily cap reaches 80% (once a day) -----------------------
create or replace function public.ai_budget_alert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cap integer;
  v_day timestamptz := date_trunc('day', now() at time zone 'utc') at time zone 'utc';
begin
  select least(global_daily_calls, 2000) into v_cap from public.ai_config where id;
  if v_cap is null or v_cap = 0 then
    return new;
  end if;
  if (select count(*) from public.ai_usage where created_at >= v_day and status in ('reserved', 'ok'))
       >= ceil(v_cap * 0.8)
     and not exists (
       select 1 from public.error_logs
       where message = 'ai_budget_80_percent' and created_at >= v_day
     ) then
    insert into public.error_logs (message, context)
    values ('ai_budget_80_percent', jsonb_build_object('cap', v_cap));
  end if;
  return new;
end;
$$;
revoke execute on function public.ai_budget_alert() from public, anon, authenticated;

drop trigger if exists ai_usage_budget_alert on public.ai_usage;
create trigger ai_usage_budget_alert
  after insert on public.ai_usage
  for each row execute function public.ai_budget_alert();

-- Admin: audit, overview, config and per-user block ------------------------------
alter table public.moderation_actions drop constraint if exists moderation_actions_action_check;
alter table public.moderation_actions add constraint moderation_actions_action_check
  check (action in ('delete_post', 'delete_comment', 'suspend', 'unsuspend', 'ai_config', 'ai_block', 'ai_unblock'));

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
      select jsonb_agg(jsonb_build_object('userId', user_id, 'username', username, 'calls', calls, 'blocked', blocked) order by calls desc)
      from (
        select u.user_id, p.username, count(*) as calls,
               exists (select 1 from public.ai_blocks b where b.user_id = u.user_id) as blocked
        from public.ai_usage u join public.profiles p on p.id = u.user_id
        where u.created_at >= v_day and u.status in ('reserved', 'ok')
        group by u.user_id, p.username order by count(*) desc limit 10
      ) t
    ), '[]'::jsonb),
    'features', coalesce((
      select jsonb_agg(to_jsonb(l) order by l.feature) from public.ai_feature_limits l
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.admin_set_ai_config(
  p_enabled boolean,
  p_global_daily_calls integer,
  p_user_hourly integer,
  p_user_daily integer,
  p_user_monthly integer,
  p_user_daily_tokens integer
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden';
  end if;
  update public.ai_config set
    enabled = coalesce(p_enabled, enabled),
    global_daily_calls = least(greatest(coalesce(p_global_daily_calls, global_daily_calls), 0), 2000),
    user_hourly = least(greatest(coalesce(p_user_hourly, user_hourly), 0), 20),
    user_daily = least(greatest(coalesce(p_user_daily, user_daily), 0), 50),
    user_monthly = least(greatest(coalesce(p_user_monthly, user_monthly), 0), 500),
    user_daily_tokens = least(greatest(coalesce(p_user_daily_tokens, user_daily_tokens), 0), 100000),
    updated_at = now()
  where id;
  insert into public.moderation_actions (admin_id, action, details)
  values (auth.uid(), 'ai_config', jsonb_build_object(
    'enabled', p_enabled, 'global_daily_calls', p_global_daily_calls,
    'user_hourly', p_user_hourly, 'user_daily', p_user_daily,
    'user_monthly', p_user_monthly, 'user_daily_tokens', p_user_daily_tokens));
end;
$$;

create or replace function public.admin_set_ai_block(p_user uuid, p_blocked boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden';
  end if;
  if p_blocked then
    insert into public.ai_blocks (user_id) values (p_user) on conflict do nothing;
  else
    delete from public.ai_blocks where user_id = p_user;
  end if;
  insert into public.moderation_actions (admin_id, action, target_user_id)
  values (auth.uid(), case when p_blocked then 'ai_block' else 'ai_unblock' end, p_user);
end;
$$;

revoke execute on function public.admin_ai_overview() from public, anon;
revoke execute on function public.admin_set_ai_config(boolean, integer, integer, integer, integer, integer) from public, anon;
revoke execute on function public.admin_set_ai_block(uuid, boolean) from public, anon;
grant execute on function public.admin_ai_overview() to authenticated;
grant execute on function public.admin_set_ai_config(boolean, integer, integer, integer, integer, integer) to authenticated;
grant execute on function public.admin_set_ai_block(uuid, boolean) to authenticated;
