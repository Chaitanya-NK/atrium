-- HR changes someone's job details. Every field is sent; only real changes are saved and logged.
-- The audit row keeps each change as it read at the time, names not ids:
--   {"changes": [{"field": "manager", "from": "Arjun Rao", "to": "Neha Gupta"}]}
-- so the history still reads right after a department is renamed or a manager leaves.
create or replace function hr_update_job(
  p_actor_id      uuid,
  p_employee_id   uuid,
  p_title         text,
  p_department_id uuid,
  p_location_id   uuid,
  p_manager_id    uuid,
  p_join_date     date,
  p_emp_code      text,
  p_birth_date    date
)
returns table (changed integer)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_old     employees;
  v_title   text := btrim(p_title);
  v_code    text := upper(btrim(p_emp_code));
  v_changes jsonb := '[]'::jsonb;
begin
  perform app_require_scope_all(p_actor_id, 'employee.manage');

  select * into v_old from employees e where e.id = p_employee_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  if v_old.status = 'exited' then
    raise exception 'employee_exited' using errcode = 'AT422';
  end if;

  if v_code is distinct from v_old.emp_code
     and exists (select 1 from employees e where upper(e.emp_code) = v_code and e.id <> p_employee_id) then
    raise exception 'emp_code_taken' using errcode = 'AT422';
  end if;
  if not exists (select 1 from departments d where d.id = p_department_id) then
    raise exception 'department_not_found' using errcode = 'AT422';
  end if;
  if not exists (select 1 from locations l where l.id = p_location_id) then
    raise exception 'location_not_found' using errcode = 'AT422';
  end if;
  if p_birth_date is not null
     and (p_birth_date > current_date or p_birth_date < current_date - interval '100 years') then
    raise exception 'birth_date_invalid' using errcode = 'AT422';
  end if;

  -- A new manager: someone else, who has joined and isn't leaving, and not anyone in their own
  -- reporting line (that would make a loop). Keeping the current manager is always fine.
  if p_manager_id is distinct from v_old.manager_id and p_manager_id is not null then
    if p_manager_id = p_employee_id then
      raise exception 'manager_self' using errcode = 'AT422';
    end if;
    if not exists (
      select 1 from employees m join users mu on mu.id = m.user_id
      where m.id = p_manager_id and m.status = 'active' and m.archived_at is null
        and mu.status = 'active'
    ) then
      raise exception 'manager_not_active' using errcode = 'AT422';
    end if;
    if exists (
      with recursive chain as (
        select m.id, m.manager_id from employees m where m.id = p_manager_id
        union
        select e.id, e.manager_id from employees e join chain c on e.id = c.manager_id
      )
      select 1 from chain where chain.id = p_employee_id
    ) then
      raise exception 'manager_cycle' using errcode = 'AT422';
    end if;
  end if;

  -- What changed, in words. Ids become names, dates stay 'YYYY-MM-DD'.
  select coalesce(jsonb_agg(jsonb_build_object('field', c.field, 'from', c.old_value, 'to', c.new_value)
                            order by c.ord), '[]'::jsonb)
  into v_changes
  from (values
    (1, 'title',      v_old.title, v_title),
    (2, 'department', (select d.name from departments d where d.id = v_old.department_id),
                      (select d.name from departments d where d.id = p_department_id)),
    (3, 'location',   (select l.name from locations l where l.id = v_old.location_id),
                      (select l.name from locations l where l.id = p_location_id)),
    (4, 'manager',    (select u.name from employees m join users u on u.id = m.user_id where m.id = v_old.manager_id),
                      (select u.name from employees m join users u on u.id = m.user_id where m.id = p_manager_id)),
    (5, 'join_date',  v_old.join_date::text, p_join_date::text),
    (6, 'emp_code',   v_old.emp_code, v_code),
    (7, 'birth_date', v_old.birth_date::text, p_birth_date::text)
  ) as c(ord, field, old_value, new_value)
  where c.old_value is distinct from c.new_value
     -- Two managers can share a name: compare ids for that one.
     or (c.field = 'manager' and p_manager_id is distinct from v_old.manager_id);

  if jsonb_array_length(v_changes) = 0 then
    return query select 0;
    return;
  end if;

  update employees e set
    title         = v_title,
    department_id = p_department_id,
    location_id   = p_location_id,
    manager_id    = p_manager_id,
    join_date     = p_join_date,
    emp_code      = v_code,
    birth_date    = p_birth_date,
    updated_at    = now()
  where e.id = p_employee_id;

  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (p_actor_id, 'employee.job_updated', 'employee', p_employee_id,
          jsonb_build_object('changes', v_changes));

  return query select jsonb_array_length(v_changes);
end;
$$;
