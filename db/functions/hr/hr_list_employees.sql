-- HR's view of everyone: the four tabs of the Employees page.
--   invited: added, but hasn't set up sign-in yet
--   active:  signed up and working
--   leaving: working their notice period
--   exited:  gone (nothing is deleted)
create or replace function hr_employee_stage(p_user_status user_status, p_status employment_status)
returns text
language sql
immutable
set search_path = public, pg_temp
as $$
  select case
    when p_status = 'exited'        then 'exited'
    when p_status = 'notice_period' then 'leaving'
    when p_user_status = 'invited'  then 'invited'
    else 'active'
  end;
$$;

create or replace function hr_count_employees(p_actor_id uuid)
returns table (stage text, total bigint)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_scope_all(p_actor_id, 'employee.manage');

  return query
  select hr_employee_stage(u.status, e.status) as stage, count(*)
  from employees e
  join users u on u.id = e.user_id
  group by 1;
end;
$$;

create or replace function hr_list_employees(
  p_actor_id      uuid,
  p_stage         text,
  p_search        text,
  p_department_id uuid,
  p_location_id   uuid
)
returns table (
  employee_id       uuid,
  name              text,
  email             text,
  title             text,
  department        text,
  location          text,
  manager_name      text,
  emp_code          text,
  join_date         text,
  last_working_day  text,
  invite_sent_at    timestamptz,
  invite_expires_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_search text := nullif(btrim(p_search), '');
begin
  perform app_require_scope_all(p_actor_id, 'employee.manage');

  return query
  select e.id, u.name, u.email, e.title, d.name, l.name, mu.name, e.emp_code, e.join_date::text,
         e.last_working_day::text, inv.created_at, inv.expires_at
  from employees e
  join users u        on u.id = e.user_id
  join departments d  on d.id = e.department_id
  join locations l    on l.id = e.location_id
  left join employees m on m.id = e.manager_id
  left join users mu    on mu.id = m.user_id
  -- The newest unused invite, for "sent 2 days ago" / "expired". Only invited people have one.
  left join lateral (
    select t.created_at, t.expires_at
    from auth_tokens t
    where t.user_id = u.id and t.purpose = 'invite' and t.used_at is null
    order by t.created_at desc
    limit 1
  ) inv on u.status = 'invited'
  where hr_employee_stage(u.status, e.status) = p_stage
    and (p_department_id is null or e.department_id = p_department_id)
    and (p_location_id is null or e.location_id = p_location_id)
    and (v_search is null
         or u.name     ilike '%' || v_search || '%'
         or u.email    ilike '%' || v_search || '%'
         or e.emp_code ilike '%' || v_search || '%')
  -- People still to join by start date, leavers by last day (soonest first, latest exit first
  -- once gone); everyone else by name.
  order by case when p_stage = 'invited' then e.join_date end,
           case when p_stage = 'leaving' then e.last_working_day end,
           case when p_stage = 'exited' then e.last_working_day end desc,
           u.name
  limit 500;
end;
$$;
