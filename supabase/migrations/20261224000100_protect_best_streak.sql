-- rituals.best_streak is computed by the server, like streak. It was added
-- after guard_ritual_write(), so the guard has to cover it too. Same function
-- as in 20261116000200_security_hardening.sql plus the two best_streak lines.
create or replace function public.guard_ritual_write()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if not public.is_api_role() then
    return new;
  end if;

  new.essence_reward := public.ritual_base_reward(new.difficulty, new.frequency);

  if tg_op = 'INSERT' then
    new.streak := 0;
    new.best_streak := 0;
    new.created_at := now();
  else
    new.id := old.id;
    new.user_id := old.user_id;
    new.streak := old.streak;
    new.best_streak := old.best_streak;
    new.created_at := old.created_at;
  end if;

  -- COD-03: master rituals require the Binding Contract. Existing master
  -- rituals are kept; the check only applies when a ritual becomes master.
  if new.difficulty = 'master'
     and (tg_op = 'INSERT' or old.difficulty <> 'master')
     and not public.is_admin()
     and not exists (
       select 1 from public.inventory i
       where i.user_id = new.user_id and i.item_id = 'binding_contract' and i.quantity > 0
     ) then
    raise exception 'binding_contract_required' using errcode = 'P0001';
  end if;

  return new;
end;
$$;
