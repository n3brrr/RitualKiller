-- Withdrawing the AI consent deletes the weekly reports made with it. A trigger
-- covers both set_ai_consent() and a direct update of user_settings.

create or replace function public.delete_ai_reports_on_withdrawal()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.ai_coach_reports where user_id = new.user_id;
  return null;
end;
$$;

drop trigger if exists delete_ai_reports_on_withdrawal on public.user_settings;
create trigger delete_ai_reports_on_withdrawal
  after update of ai_consent_at on public.user_settings
  for each row when (old.ai_consent_at is not null and new.ai_consent_at is null)
  execute function public.delete_ai_reports_on_withdrawal();

-- The consent can be withdrawn while the report is being generated: it is then
-- not stored. FOR SHARE waits for a withdrawal that has not been committed yet.
-- Only this week's report is ever shown, so older ones are removed here.
create or replace function public.guard_ai_report()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform 1 from public.user_settings
  where user_id = new.user_id and ai_consent_at is not null
  for share;
  if not found then
    return null;
  end if;
  delete from public.ai_coach_reports
  where user_id = new.user_id and week_start < new.week_start - 35;
  return new;
end;
$$;

drop trigger if exists guard_ai_report on public.ai_coach_reports;
create trigger guard_ai_report
  before insert on public.ai_coach_reports
  for each row execute function public.guard_ai_report();

revoke execute on function public.delete_ai_reports_on_withdrawal() from public, anon, authenticated;
revoke execute on function public.guard_ai_report() from public, anon, authenticated;

-- Reports of users who had already withdrawn it.
delete from public.ai_coach_reports r
where not exists (
  select 1 from public.user_settings s
  where s.user_id = r.user_id and s.ai_consent_at is not null
);
