-- Tells the administrators, inside the app, when errors appear in error_logs.
--
-- That table mixes errors written by the server (user_id is null) and errors
-- reported by browsers, which any signed-in user can make up. So a user must
-- never be able to silence an alert: server errors have their own fingerprint
-- and no cap, and users have a cap each besides the global one.

-- Server-side limits: until now only the client throttled its reports. The WHEN
-- clause matters: server errors have no user, and count_rate_limit needs one.
drop trigger if exists rate_limit_error_logs on public.error_logs;
create trigger rate_limit_error_logs
  after insert on public.error_logs
  for each row when (public.is_api_role())
  execute function public.count_rate_limit('user_id', '60', '1 hour');
drop trigger if exists set_created_at on public.error_logs;
create trigger set_created_at
  before insert on public.error_logs
  for each row when (public.is_api_role())
  execute function public.set_created_at();

-- One row per kind of error. Only the trigger below touches it.
create table if not exists public.error_alerts (
  fingerprint text primary key,
  from_server boolean not null,
  -- Who triggered the last alert, to cap how many one user can cause.
  alerted_user uuid references public.profiles (id) on delete set null,
  occurrences integer not null default 1,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  last_alert_at timestamptz
);
create index if not exists error_alerts_last_alert_idx on public.error_alerts (last_alert_at);
alter table public.error_alerts enable row level security;
revoke all on public.error_alerts from public, anon, authenticated;

create or replace function public.alert_admins_on_error()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_server constant boolean := new.user_id is null;
  -- Ids and numbers change between occurrences of the same error.
  v_fingerprint constant text := (case when v_server then 'server:' else 'client:' end)
    || md5(regexp_replace(
      lower(left(new.message, 500)),
      '[0-9a-f]{8}-[0-9a-f-]{27}|[0-9]+', '#', 'g'
    ));
  v_alert public.error_alerts%rowtype;
begin
  -- One at a time, so parallel errors see each other's alerts.
  perform pg_advisory_xact_lock(hashtext('ritualkiller:error_alerts'));

  delete from public.error_alerts where last_seen < now() - interval '30 days';

  insert into public.error_alerts as a (fingerprint, from_server)
  values (v_fingerprint, v_server)
  on conflict (fingerprint) do update
    set occurrences = a.occurrences + 1, last_seen = now()
  returning * into v_alert;

  -- Shorter for the server: it writes some errors once a day at most, so a
  -- dropped one would not come back.
  if v_alert.last_alert_at
     > now() - (case when v_server then interval '1 hour' else interval '24 hours' end) then
    return null;
  end if;

  -- An alert dropped here is not marked as sent: the next occurrence tries again.
  if not v_server and (
    (select count(*) from public.error_alerts
     where not from_server and last_alert_at > now() - interval '1 hour') >= 10
    or (select count(*) from public.error_alerts
        where alerted_user = new.user_id and last_alert_at > now() - interval '1 hour') >= 2
  ) then
    return null;
  end if;

  update public.error_alerts
  set last_alert_at = now(), alerted_user = new.user_id
  where fingerprint = v_fingerprint;

  -- The text of the error is not copied: a user may have written it.
  insert into public.notifications (user_id, type, title, message, data)
  select p.id, 'error_alert', 'New error', 'Check the error log.',
         jsonb_build_object('fromServer', v_server, 'errorId', new.id)
  from public.profiles p
  where p.is_admin;
  return null;
exception when others then
  -- Alerting must never lose the error, nor break who reported it (ai_reserve).
  raise warning 'alert_admins_on_error: %', sqlerrm;
  return null;
end;
$$;
revoke execute on function public.alert_admins_on_error() from public, anon, authenticated;

drop trigger if exists zz_alert_admins_on_error on public.error_logs;
create trigger zz_alert_admins_on_error
  after insert on public.error_logs
  for each row execute function public.alert_admins_on_error();
