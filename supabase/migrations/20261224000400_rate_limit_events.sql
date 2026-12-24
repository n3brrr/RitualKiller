-- The spam limits counted the rows that were left, so deleting and writing again
-- started them over. They now count events that users cannot delete.

create table if not exists public.rate_limit_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null,
  created_at timestamptz not null default now()
);
create index if not exists rate_limit_events_lookup_idx
  on public.rate_limit_events (user_id, kind, created_at);
create index if not exists rate_limit_events_created_idx
  on public.rate_limit_events (created_at);
alter table public.rate_limit_events enable row level security;
revoke all on public.rate_limit_events from public, anon, authenticated;

-- The date of a row sent through the API is always the one of the server.
create or replace function public.set_created_at()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  new.created_at := now();
  return new;
end;
$$;

-- TG_ARGV = (user column, max rows, window). It runs as its owner to write the
-- events, so is_api_role() cannot be used inside: the WHEN clause of the
-- triggers evaluates it as the caller. AFTER INSERT, so only rows that passed RLS
-- and were really inserted count (following twice is ignored by the upsert).
create or replace function public.count_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := (to_jsonb(new) ->> tg_argv[0])::uuid;
begin
  if public.is_admin() then
    return null;
  end if;

  -- One at a time per user and table, so parallel requests count each other.
  perform pg_advisory_xact_lock(hashtext('rate_limit:' || tg_table_name || ':' || v_user));

  if (
    select count(*) from public.rate_limit_events
    where user_id = v_user and kind = tg_table_name
      and created_at > now() - tg_argv[2]::interval
  ) >= tg_argv[1]::integer then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;

  insert into public.rate_limit_events (user_id, kind) values (v_user, tg_table_name);
  -- Old events of anyone, a few at a time: some users never write again.
  delete from public.rate_limit_events where id in (
    select id from public.rate_limit_events
    where created_at < now() - interval '1 day'
    limit 100 for update skip locked
  );
  return null;
end;
$$;

revoke execute on function public.set_created_at() from public, anon, authenticated;
revoke execute on function public.count_rate_limit() from public, anon, authenticated;

drop trigger if exists rate_limit_posts on public.posts;
create trigger rate_limit_posts
  after insert on public.posts
  for each row when (public.is_api_role())
  execute function public.count_rate_limit('user_id', '10', '10 minutes');
drop trigger if exists set_created_at on public.posts;
create trigger set_created_at
  before insert on public.posts
  for each row when (public.is_api_role())
  execute function public.set_created_at();

drop trigger if exists rate_limit_comments on public.comments;
create trigger rate_limit_comments
  after insert on public.comments
  for each row when (public.is_api_role())
  execute function public.count_rate_limit('user_id', '30', '10 minutes');
drop trigger if exists set_created_at on public.comments;
create trigger set_created_at
  before insert on public.comments
  for each row when (public.is_api_role())
  execute function public.set_created_at();

drop trigger if exists rate_limit_reports on public.reports;
create trigger rate_limit_reports
  after insert on public.reports
  for each row when (public.is_api_role())
  execute function public.count_rate_limit('reporter_id', '10', '1 hour');
drop trigger if exists set_created_at on public.reports;
create trigger set_created_at
  before insert on public.reports
  for each row when (public.is_api_role())
  execute function public.set_created_at();

drop trigger if exists rate_limit_follows on public.follows;
create trigger rate_limit_follows
  after insert on public.follows
  for each row when (public.is_api_role())
  execute function public.count_rate_limit('follower_id', '60', '1 hour');
drop trigger if exists set_created_at on public.follows;
create trigger set_created_at
  before insert on public.follows
  for each row when (public.is_api_role())
  execute function public.set_created_at();

drop function if exists public.enforce_rate_limit();

-- The Potion of Oblivion restores real streaks: a day that only exists in an
-- imported backup does not count as done. Same function plus `not l.imported`.
create or replace function public.consume_item(p_item_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item public.shop_items%rowtype;
  v_quantity integer;
  v_yesterday date;
  v_restored integer := 0;
  v_ritual record;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  select * into v_item from public.shop_items where id = p_item_id;
  if not found then
    raise exception 'item not found';
  end if;

  select quantity into v_quantity
  from public.inventory
  where user_id = auth.uid() and item_id = p_item_id
  for update;
  if not found or v_quantity <= 0 then
    return jsonb_build_object('success', false, 'reason', 'not_owned');
  end if;

  if not v_item.consumable then
    return jsonb_build_object('success', false, 'reason', 'passive_item');
  end if;

  if v_item.effect_type = 'essence_boost' then
    insert into public.active_buffs (user_id, item_id, multiplier, expires_at)
    values (
      auth.uid(),
      p_item_id,
      least(coalesce(v_item.effect_value, 1.25), 3),
      now() + make_interval(secs => coalesce(v_item.duration_ms, 86400000) / 1000.0)
    );
  elsif v_item.effect_type = 'restore_streak' then
    -- Daily rituals that were done the day before yesterday but not yesterday.
    v_yesterday := public.user_today(auth.uid()) - 1;
    for v_ritual in
      select r.id from public.rituals r
      where r.user_id = auth.uid()
        and r.archived_at is null
        and r.frequency = 'daily'
        and exists (
          select 1 from public.ritual_logs l where l.ritual_id = r.id and l.date = v_yesterday - 1
            and not l.imported
        )
        and not exists (
          select 1 from public.ritual_logs l where l.ritual_id = r.id and l.date = v_yesterday
        )
    loop
      insert into public.ritual_logs (ritual_id, user_id, date, essence_gained, protected)
      values (v_ritual.id, auth.uid(), v_yesterday, 0, true);
      perform public.refresh_ritual_streak(v_ritual.id);
      v_restored := v_restored + 1;
    end loop;

    if v_restored = 0 then
      return jsonb_build_object('success', false, 'reason', 'nothing_to_restore');
    end if;
  end if;

  if v_quantity = 1 then
    delete from public.inventory where user_id = auth.uid() and item_id = p_item_id;
  else
    update public.inventory set quantity = quantity - 1
    where user_id = auth.uid() and item_id = p_item_id;
  end if;

  return jsonb_build_object('success', true, 'restored', v_restored);
end;
$$;
