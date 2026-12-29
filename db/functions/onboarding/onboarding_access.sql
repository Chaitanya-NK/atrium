-- Shared pieces for the onboarding functions. Internal: not for the app login on its own.

-- HR (and admins): every joiner, every task, the templates.
create or replace function onboarding_can_manage(p_actor_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select app_permission_scope(p_actor_id, 'onboarding.manage') is not distinct from 'all';
$$;
revoke execute on function onboarding_can_manage(uuid) from public, app_exec;

-- IT people: IT's tasks for every joiner.
create or replace function onboarding_is_it(p_actor_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select app_permission_scope(p_actor_id, 'onboarding.it') is not distinct from 'all';
$$;
revoke execute on function onboarding_is_it(uuid) from public, app_exec;

-- Whether a task is this person's own to do: IT's for IT people, the manager's for the
-- joiner's manager, the buddy's for the buddy and the joiner's for the joiner. HR's tasks are
-- done from the HR board, so they are nobody's "own" here.
create or replace function onboarding_owns(
  p_me        uuid,
  p_is_it     boolean,
  p_owner     onboarding_owner,
  p_joiner_id uuid,
  p_manager_id uuid,
  p_buddy_id  uuid
)
returns boolean
language sql
immutable
set search_path = public, pg_temp
as $$
  select p_me is not null and case p_owner
    when 'it' then p_is_it
    when 'manager' then p_manager_id = p_me
    when 'buddy' then p_buddy_id = p_me
    when 'joiner' then p_joiner_id = p_me
    else false
  end;
$$;
revoke execute on function onboarding_owns(uuid, boolean, onboarding_owner, uuid, uuid, uuid)
  from public, app_exec;

-- Where a checklist is: starting soon (before the start date), in the first 30 days, or done
-- (every task ticked, or 30 days after the start date).
create or replace function onboarding_stage(p_start date, p_open bigint, p_today date)
returns text
language sql
immutable
set search_path = public, pg_temp
as $$
  select case
    when p_open = 0 or p_start + 30 < p_today then 'done'
    when p_start > p_today then 'soon'
    else 'first30'
  end;
$$;
revoke execute on function onboarding_stage(date, bigint, date) from public, app_exec;

-- Starts someone's checklist: the company's tasks plus their department's, due relative to
-- their join date. Nothing happens if they already have one.
create or replace function onboarding_start(p_employee_id uuid, p_hr_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_emp employees;
  v_id  uuid;
begin
  select * into v_emp from employees e where e.id = p_employee_id;
  if v_emp.id is null then
    raise exception 'not_found' using errcode = 'AT422';
  end if;

  insert into onboardings (employee_id, start_date, hr_id)
  values (v_emp.id, v_emp.join_date, p_hr_id)
  on conflict (employee_id) do nothing
  returning id into v_id;
  if v_id is null then
    return (select o.id from onboardings o where o.employee_id = v_emp.id);
  end if;

  insert into onboarding_tasks (onboarding_id, template_task_id, title, hint, owner, due_date,
                                joiner_sees, link)
  select v_id, t.id, t.title, t.hint, t.owner, v_emp.join_date + t.due_days, t.joiner_sees, t.link
  from onboarding_template_tasks t
  where t.department_id is null or t.department_id = v_emp.department_id;

  -- With no policy to confirm, that to-do is already done.
  perform policies_sync_onboarding(v_emp.id, p_hr_id);
  return v_id;
end;
$$;
revoke execute on function onboarding_start(uuid, uuid) from public, app_exec;

-- A task's title and hint, trimmed and checked. Empty hint is none.
create or replace function onboarding_check_text(p_title text, p_hint text)
returns table (title text, hint text)
language plpgsql
immutable
set search_path = public, pg_temp
as $$
declare
  v_title text := btrim(coalesce(p_title, ''));
  v_hint  text := nullif(btrim(coalesce(p_hint, '')), '');
begin
  if char_length(v_title) not between 1 and 80 then
    raise exception 'title_invalid' using errcode = 'AT422';
  end if;
  if char_length(coalesce(v_hint, '')) > 160 then
    raise exception 'hint_too_long' using errcode = 'AT422';
  end if;
  return query select v_title, v_hint;
end;
$$;
revoke execute on function onboarding_check_text(text, text) from public, app_exec;

-- The join date moved: so does the checklist, tasks and all.
create or replace function onboarding_follow_join_date()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update onboarding_tasks t
  set due_date = t.due_date + (new.join_date - old.join_date)
  from onboardings o
  where o.employee_id = new.id and t.onboarding_id = o.id;
  update onboardings o set start_date = new.join_date where o.employee_id = new.id;
  return null;
end;
$$;
revoke execute on function onboarding_follow_join_date() from public, app_exec;

drop trigger if exists employees_onboarding_join_date on employees;
create trigger employees_onboarding_join_date
  after update of join_date on employees
  for each row when (old.join_date is distinct from new.join_date)
  execute function onboarding_follow_join_date();

-- IT handed the joiner an asset: one open task for that kind ticks itself. With several (a
-- monitor and a headset from the welcome kit), the one whose item the asset's name mentions.
create or replace function onboarding_tick_asset()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update onboarding_tasks t
  set done_at = now(), done_by = new.actor_id
  where t.id = (
    select x.id
    from onboarding_tasks x
    join onboardings o on o.id = x.onboarding_id
    join assets a on a.id = new.asset_id
    where o.employee_id = new.employee_id and x.done_at is null and x.link::text = a.kind::text
    order by (x.kit_item is not null and a.name ilike '%' || x.kit_item || '%') desc, x.due_date,
             x.created_at
    limit 1);
  return null;
end;
$$;
revoke execute on function onboarding_tick_asset() from public, app_exec;

drop trigger if exists asset_events_onboarding on asset_events;
create trigger asset_events_onboarding
  after insert on asset_events
  for each row when (new.kind = 'assigned' and new.employee_id is not null)
  execute function onboarding_tick_asset();

-- Ticks (or unticks) a checklist's tasks that tick themselves on this link.
create or replace function onboarding_tick_link(
  p_onboarding_id uuid,
  p_link          onboarding_link,
  p_done          boolean,
  p_by            uuid
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_done then
    update onboarding_tasks t set done_at = now(), done_by = p_by
    where t.onboarding_id = p_onboarding_id and t.link = p_link and t.done_at is null;
  else
    update onboarding_tasks t set done_at = null, done_by = null
    where t.onboarding_id = p_onboarding_id and t.link = p_link and t.done_at is not null;
  end if;
end;
$$;
revoke execute on function onboarding_tick_link(uuid, onboarding_link, boolean, uuid)
  from public, app_exec;

-- A joiner's own checklist, or any for HR; locked for a change. Anyone else: a 403. A missing
-- checklist is a rule.
create or replace function onboarding_lock_joiner(p_actor_id uuid, p_onboarding_id uuid)
returns onboardings
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_o onboardings;
begin
  perform app_require_actor(p_actor_id);
  select * into v_o from onboardings o where o.id = p_onboarding_id for update;
  if v_o.id is null then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  if v_o.employee_id is distinct from app_actor_employee(p_actor_id)
     and not onboarding_can_manage(p_actor_id) then
    raise exception 'Not allowed: onboarding joiner' using errcode = 'AT403';
  end if;
  return v_o;
end;
$$;
revoke execute on function onboarding_lock_joiner(uuid, uuid) from public, app_exec;

-- Whether the viewer may read this joiner's details: the joiner, or HR.
create or replace function onboarding_can_see_joiner(p_actor_id uuid, p_onboarding_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select onboarding_can_manage(p_actor_id)
      or exists (select 1 from onboardings o where o.id = p_onboarding_id
                 and o.employee_id = app_actor_employee(p_actor_id));
$$;
revoke execute on function onboarding_can_see_joiner(uuid, uuid) from public, app_exec;
