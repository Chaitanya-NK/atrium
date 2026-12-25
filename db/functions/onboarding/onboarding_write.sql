-- Changing checklists: ticking tasks, one-off tasks, the buddy.

-- Ticks a task, or unticks it. HR can tick anything; everyone else only their own tasks.
-- Returns the checklist, so the app can check whether the joiner is ready.
create or replace function onboarding_set_done(p_actor_id uuid, p_task_id uuid, p_done boolean)
returns table (onboarding_id uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me   uuid := app_actor_employee(p_actor_id);
  v_task onboarding_tasks;
  v_ok   boolean;
begin
  perform app_require_actor(p_actor_id);
  select * into v_task from onboarding_tasks t where t.id = p_task_id for update;
  if v_task.id is null then
    raise exception 'not_found' using errcode = 'AT422';
  end if;

  select onboarding_can_manage(p_actor_id)
      or onboarding_owns(v_me, onboarding_is_it(p_actor_id), v_task.owner, e.id, e.manager_id,
                         o.buddy_id)
  into v_ok
  from onboardings o
  join employees e on e.id = o.employee_id
  where o.id = v_task.onboarding_id;
  if not coalesce(v_ok, false) then
    raise exception 'Not allowed: onboarding task' using errcode = 'AT403';
  end if;

  if p_done and v_task.done_at is null then
    update onboarding_tasks t set done_at = now(), done_by = v_me where t.id = p_task_id;
  elsif not p_done and v_task.done_at is not null then
    update onboarding_tasks t set done_at = null, done_by = null where t.id = p_task_id;
  end if;
  return query select v_task.onboarding_id;
end;
$$;

-- The joiner's checklist, locked, if the viewer may change it: HR, or the joiner's manager.
create or replace function onboarding_lock_for_change(p_actor_id uuid, p_onboarding_id uuid)
returns table (onboarding onboardings, by_hr boolean)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_o       onboardings;
  v_manager uuid;
  v_hr      boolean := onboarding_can_manage(p_actor_id);
begin
  perform app_require_actor(p_actor_id);
  select * into v_o from onboardings o where o.id = p_onboarding_id for update;
  if v_o.id is null then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  select e.manager_id into v_manager from employees e where e.id = v_o.employee_id;
  if not v_hr and v_manager is distinct from app_actor_employee(p_actor_id) then
    raise exception 'Not allowed: onboarding change' using errcode = 'AT403';
  end if;
  return query select v_o, v_hr;
end;
$$;
revoke execute on function onboarding_lock_for_change(uuid, uuid) from public, app_exec;

-- A task just for this person. HR can give it to anyone; a manager to themselves, the buddy
-- or the joiner. Due within 60 days either side of the start date.
create or replace function onboarding_add_task(
  p_actor_id      uuid,
  p_onboarding_id uuid,
  p_title         text,
  p_hint          text,
  p_owner         onboarding_owner,
  p_due_date      date,
  p_joiner_sees   boolean
)
returns table (task_id uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_lock record;
  v_text record;
  v_id   uuid;
begin
  select * into v_lock from onboarding_lock_for_change(p_actor_id, p_onboarding_id);
  select * into v_text from onboarding_check_text(p_title, p_hint);
  if p_owner is null or (not v_lock.by_hr and p_owner not in ('manager', 'buddy', 'joiner')) then
    raise exception 'owner_not_allowed' using errcode = 'AT422';
  end if;
  if p_due_date is null then
    raise exception 'date_required' using errcode = 'AT422';
  end if;
  if abs(p_due_date - (v_lock.onboarding).start_date) > 60 then
    raise exception 'due_out_of_range' using errcode = 'AT422';
  end if;

  insert into onboarding_tasks (onboarding_id, title, hint, owner, due_date, joiner_sees,
                                added_by, one_off)
  values (p_onboarding_id, v_text.title, v_text.hint, p_owner, p_due_date,
          p_owner = 'joiner' or coalesce(p_joiner_sees, false), app_actor_employee(p_actor_id),
          true)
  returning id into v_id;
  return query select v_id;
end;
$$;

-- Removes a one-off task: HR, or whoever added it. Template tasks stay; tick them instead.
create or replace function onboarding_remove_task(p_actor_id uuid, p_task_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_task onboarding_tasks;
begin
  perform app_require_actor(p_actor_id);
  select * into v_task from onboarding_tasks t where t.id = p_task_id for update;
  if v_task.id is null then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  if not onboarding_can_manage(p_actor_id)
     and v_task.added_by is distinct from app_actor_employee(p_actor_id) then
    raise exception 'Not allowed: onboarding task' using errcode = 'AT403';
  end if;
  if not v_task.one_off then
    raise exception 'not_one_off' using errcode = 'AT422';
  end if;
  delete from onboarding_tasks t where t.id = p_task_id;
end;
$$;

-- Picks the joiner's buddy (null: nobody). HR or the joiner's manager. Picking one ticks the
-- "pick a buddy" task; taking the buddy away unticks it.
create or replace function onboarding_set_buddy(
  p_actor_id      uuid,
  p_onboarding_id uuid,
  p_buddy_id      uuid
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_lock record;
begin
  select * into v_lock from onboarding_lock_for_change(p_actor_id, p_onboarding_id);
  if p_buddy_id is not null and (
       p_buddy_id = (v_lock.onboarding).employee_id
       or not exists (select 1 from employees e where e.id = p_buddy_id
                      and e.status in ('active', 'notice_period') and e.archived_at is null)) then
    raise exception 'buddy_invalid' using errcode = 'AT422';
  end if;

  update onboardings o set buddy_id = p_buddy_id where o.id = p_onboarding_id;
  if p_buddy_id is not null then
    update onboarding_tasks t set done_at = now(), done_by = app_actor_employee(p_actor_id)
    where t.onboarding_id = p_onboarding_id and t.link = 'buddy' and t.done_at is null;
  else
    update onboarding_tasks t set done_at = null, done_by = null
    where t.onboarding_id = p_onboarding_id and t.link = 'buddy';
  end if;
end;
$$;
