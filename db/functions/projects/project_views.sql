-- One person's projects, and the allocation grid.

-- Someone's projects, now and before, for My projects and their profile. Who is on what isn't
-- private: anyone signed in can see it. is_current: still on it and it isn't completed.
-- counted: it takes part of their week (current, and the project is planning or active).
-- p_employee_id null: the viewer's own projects.
create or replace function project_person_list(p_actor_id uuid, p_employee_id uuid)
returns table (
  project_id     uuid,
  code           text,
  name           text,
  client         text,
  status         project_status,
  health         project_health,
  lead_name      text,
  role           text,
  allocation     int,
  joined_on      text,
  left_on        text,
  end_date       text,
  next_milestone jsonb,
  is_current     boolean,
  counted        boolean
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_employee uuid := coalesce(p_employee_id, app_actor_employee(p_actor_id));
begin
  perform app_require_actor(p_actor_id);

  return query
  select p.id, p.code, p.name, p.client, p.status, p.health, lu.name,
         m.role, m.allocation, m.joined_on::text, m.left_on::text, p.end_date::text,
         (select jsonb_build_object('name', s.name, 'due_date', s.due_date::text)
          from project_milestones s
          where s.project_id = p.id and s.status <> 'done'
          order by s.due_date, s.created_at limit 1),
         m.left_on is null and p.status <> 'completed',
         m.left_on is null and p.status in ('planning', 'active')
  from project_members m
  join projects p on p.id = m.project_id
  left join employees l on l.id = p.lead_id
  left join users lu    on lu.id = l.user_id
  where m.employee_id = v_employee
  order by (m.left_on is null and p.status <> 'completed') desc,
           case when m.left_on is null and p.status <> 'completed' then m.allocation end desc nulls last,
           coalesce(m.left_on, p.end_date, m.joined_on) desc, p.name;
end;
$$;

-- Who is on what: one row per person with their share on each open project (planning, active
-- or on hold; on hold doesn't count towards the total).
--   p_view 'direct':  the viewer's direct reports
--   p_view 'under':   everyone below the viewer, at any depth
--   p_view 'company': everyone (needs project.allocation.read for all)
create or replace function project_allocation_grid(p_actor_id uuid, p_view text)
returns table (
  employee_id      uuid,
  name             text,
  title            text,
  photo_version    int,
  department       text,
  total_allocation int,
  projects         jsonb
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me    uuid := app_actor_employee(p_actor_id);
  v_scope permission_scope;
begin
  perform app_require_actor(p_actor_id);
  v_scope := app_permission_scope(p_actor_id, 'project.allocation.read');
  if v_scope is null or (p_view = 'company' and v_scope <> 'all') then
    raise exception 'Not allowed: project.allocation.read' using errcode = 'AT403';
  end if;
  if p_view not in ('direct', 'under', 'company') then
    raise exception 'invalid_view' using errcode = 'AT422';
  end if;
  if p_view <> 'company' and v_me is null then
    return;
  end if;

  return query
  with recursive below as (
    select e.id, array[v_me, e.id] as seen
    from employees e
    where p_view <> 'company' and e.manager_id = v_me and e.archived_at is null
    union all
    select e.id, b.seen || e.id
    from employees e
    join below b on e.manager_id = b.id
    where p_view = 'under' and e.archived_at is null and not e.id = any(b.seen)
  ),
  people as (
    select b.id from below b
    union
    select e.id from employees e where p_view = 'company' and e.archived_at is null
  )
  select e.id, u.name, e.title,
         case when pr.photo_upload_id is not null then pr.photo_version end,
         d.name, project_allocation(e.id),
         coalesce((select jsonb_agg(jsonb_build_object(
                     'project_id', p.id, 'code', p.code, 'name', p.name,
                     'status', p.status, 'allocation', m.allocation)
                     order by p.code)
                   from project_members m join projects p on p.id = m.project_id
                   where m.employee_id = e.id and m.left_on is null
                     and p.status in ('planning', 'active', 'on_hold')), '[]'::jsonb)
  from people x
  join employees e   on e.id = x.id
  join users u       on u.id = e.user_id
  join departments d on d.id = e.department_id
  left join employee_profiles pr on pr.employee_id = e.id
  where e.status in ('preboarding', 'active', 'notice_period')
  order by project_allocation(e.id) desc, u.name;
end;
$$;
