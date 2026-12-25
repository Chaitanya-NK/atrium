-- Projects, for everyone: the list, one project's page, and the people picker. Who is on what
-- isn't private here: the allocation grid shows the same thing.

-- Every project with its lead, milestone progress, team size and first faces.
-- is_mine: the viewer is on it now, or leads it.
create or replace function project_list(p_actor_id uuid)
returns table (
  id               uuid,
  code             text,
  name             text,
  description      text,
  client           text,
  billable         boolean,
  status           project_status,
  health           project_health,
  lead             jsonb,
  start_date       date,
  end_date         date,
  milestones_done  int,
  milestones_total int,
  member_count     int,
  faces            jsonb,
  is_mine          boolean
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me uuid := app_actor_employee(p_actor_id);
begin
  perform app_require_actor(p_actor_id);

  return query
  select p.id, p.code, p.name, p.description, p.client, p.billable, p.status, p.health,
         case when p.lead_id is not null then app_person_card(p.lead_id) end,
         p.start_date, p.end_date,
         (select count(*)::int from project_milestones s where s.project_id = p.id and s.status = 'done'),
         (select count(*)::int from project_milestones s where s.project_id = p.id),
         (select count(*)::int from project_members m where m.project_id = p.id and m.left_on is null),
         coalesce((select jsonb_agg(app_person_card(x.employee_id) order by x.is_lead desc, x.name)
                   from (select m.employee_id, u.name, m.employee_id = p.lead_id as is_lead
                         from project_members m
                         join employees e on e.id = m.employee_id
                         join users u on u.id = e.user_id
                         where m.project_id = p.id and m.left_on is null
                         order by m.employee_id = p.lead_id desc, u.name
                         limit 5) x), '[]'::jsonb),
         v_me is not null and (p.lead_id = v_me or exists (
           select 1 from project_members m
           where m.project_id = p.id and m.employee_id = v_me and m.left_on is null))
  from projects p
  order by array_position(array['active', 'planning', 'on_hold', 'completed']::project_status[], p.status),
           p.start_date, p.name;
end;
$$;

-- One project (zero rows if it doesn't exist), and whether the viewer can change it.
create or replace function project_get(p_actor_id uuid, p_project_id uuid)
returns table (
  id          uuid,
  code        text,
  name        text,
  description text,
  client      text,
  billable    boolean,
  status      project_status,
  health      project_health,
  lead_id     uuid,
  start_date  date,
  end_date    date,
  created_by  text,
  created_on  date,
  can_edit    boolean
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);

  return query
  select p.id, p.code, p.name, p.description, p.client, p.billable, p.status, p.health,
         p.lead_id, p.start_date, p.end_date, cu.name,
         (p.created_at at time zone 'Asia/Kolkata')::date,
         project_can_edit(p_actor_id, p.id)
  from projects p
  left join employees c on c.id = p.created_by
  left join users cu    on cu.id = c.user_id
  where p.id = p_project_id;
end;
$$;

-- The people on it now, the lead first, with their share here and across all their projects.
create or replace function project_list_members(p_actor_id uuid, p_project_id uuid)
returns table (
  employee_id      uuid,
  name             text,
  title            text,
  photo_version    int,
  role             text,
  allocation       int,
  joined_on        date,
  is_lead          boolean,
  on_notice        boolean,
  total_allocation int
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);

  return query
  select e.id, u.name, e.title,
         case when pr.photo_upload_id is not null then pr.photo_version end,
         m.role, m.allocation, m.joined_on, e.id = p.lead_id, e.status = 'notice_period',
         project_allocation(e.id)
  from project_members m
  join projects p  on p.id = m.project_id
  join employees e on e.id = m.employee_id
  join users u     on u.id = e.user_id
  left join employee_profiles pr on pr.employee_id = e.id
  where m.project_id = p_project_id and m.left_on is null
  order by e.id = p.lead_id desc, m.joined_on, u.name;
end;
$$;

-- Its milestones, by due date.
create or replace function project_list_milestones(p_actor_id uuid, p_project_id uuid)
returns table (id uuid, name text, due_date date, status milestone_status, done_on date)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);

  return query
  select s.id, s.name, s.due_date, s.status, s.done_on
  from project_milestones s
  where s.project_id = p_project_id
  order by s.due_date, s.created_at;
end;
$$;

-- People who can join a project or lead one, with what their week already holds:
-- the "Add member" warning works out the new total from this.
create or replace function project_list_candidates(p_actor_id uuid)
returns table (
  employee_id      uuid,
  name             text,
  title            text,
  total_allocation int,
  projects         jsonb
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);

  return query
  select e.id, u.name, e.title, project_allocation(e.id),
         coalesce((select jsonb_agg(jsonb_build_object(
                     'project_id', p.id, 'code', p.code, 'name', p.name, 'allocation', m.allocation)
                     order by m.allocation desc, p.code)
                   from project_members m join projects p on p.id = m.project_id
                   where m.employee_id = e.id and m.left_on is null
                     and p.status in ('planning', 'active')), '[]'::jsonb)
  from employees e
  join users u on u.id = e.user_id
  where e.status in ('preboarding', 'active', 'notice_period') and e.archived_at is null
  order by u.name;
end;
$$;
