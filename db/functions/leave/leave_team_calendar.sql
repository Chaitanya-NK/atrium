-- The team calendar: who is off when, for one month (or any range up to ~3 months).
-- Default: the viewer, their manager, their teammates (same manager) and their own reports.
-- With p_department_id: everyone in that department, for people who see all leave (HR, CEO).
-- Shows approved and pending leave, never the reason. People who haven't joined by the end of
-- the range, or who have left, aren't on it.
create or replace function leave_team_calendar(
  p_actor_id      uuid,
  p_from          date,
  p_to            date,
  p_department_id uuid
)
returns table (employee_id uuid, name text, title text, relation text, leaves jsonb)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me      uuid := app_actor_employee(p_actor_id);
  v_manager uuid;
begin
  perform app_require_actor(p_actor_id);
  if p_to < p_from or p_to - p_from > 92 then
    raise exception 'invalid_range' using errcode = 'AT422';
  end if;
  if p_department_id is not null
     and app_permission_scope(p_actor_id, 'leave.request.read') is distinct from 'all' then
    raise exception 'forbidden' using errcode = 'AT403';
  end if;

  select e.manager_id into v_manager from employees e where e.id = v_me;

  return query
  with people as (
    select e.id, e.title, e.user_id,
           case
             when e.id = v_me then 'me'
             when e.id = v_manager then 'manager'
             when e.manager_id = v_me then 'report'
             when v_manager is not null and e.manager_id = v_manager then 'teammate'
             else 'member'
           end as relation
    from employees e
    where e.status <> 'exited' and e.archived_at is null and e.join_date <= p_to
      and case
            when p_department_id is not null then e.department_id = p_department_id
            else e.id = v_me or e.id = v_manager or e.manager_id = v_me
                 or (v_manager is not null and e.manager_id = v_manager)
          end
  )
  select p.id, u.name, p.title, p.relation,
         coalesce((
           select jsonb_agg(jsonb_build_object(
                    'id', r.id, 'start', r.start_date, 'end', r.end_date, 'status', r.status,
                    'type', lt.code, 'type_name', lt.name, 'color', lt.color, 'days', r.days)
                  order by r.start_date)
           from leave_requests r
           join leave_types lt on lt.id = r.leave_type_id
           where r.employee_id = p.id and r.status in ('pending', 'approved')
             and r.start_date <= p_to and r.end_date >= p_from
         ), '[]'::jsonb)
  from people p
  join users u on u.id = p.user_id
  order by case p.relation when 'me' then 0 when 'manager' then 1 when 'teammate' then 2
                           when 'report' then 3 else 4 end,
           u.name;
end;
$$;

-- Departments the viewer can pick on the team calendar: all of them for people who see all
-- leave, none for everyone else (they see their own team).
create or replace function leave_calendar_departments(p_actor_id uuid)
returns table (id uuid, name text)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  if app_permission_scope(p_actor_id, 'leave.request.read') is distinct from 'all' then
    return;
  end if;
  return query select d.id, d.name from departments d order by d.name;
end;
$$;
