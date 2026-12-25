-- Shared pieces for the project functions. Internal: not for the app login on its own.

-- How much of someone's week their projects take: current places on planning and active
-- projects. On hold and completed projects don't count.
create or replace function project_allocation(p_employee_id uuid)
returns int
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(sum(m.allocation), 0)::int
  from project_members m
  join projects p on p.id = m.project_id
  where m.employee_id = p_employee_id and m.left_on is null
    and p.status in ('planning', 'active');
$$;
revoke execute on function project_allocation(uuid) from public, app_exec;

-- Can this person change the project: its lead, or anyone with project.manage?
create or replace function project_can_edit(p_actor_id uuid, p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select app_permission_scope(p_actor_id, 'project.manage') is not distinct from 'all'
      or exists (select 1 from projects p
                 where p.id = p_project_id and p.lead_id = app_actor_employee(p_actor_id));
$$;
revoke execute on function project_can_edit(uuid, uuid) from public, app_exec;

-- Stops a change by someone who can't edit the project. A missing project is a rule, not a 403.
create or replace function project_require_edit(p_actor_id uuid, p_project_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  perform app_require_actor(p_actor_id);
  if not exists (select 1 from projects p where p.id = p_project_id) then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  if not project_can_edit(p_actor_id, p_project_id) then
    raise exception 'Not allowed: project.edit' using errcode = 'AT403';
  end if;
end;
$$;
revoke execute on function project_require_edit(uuid, uuid) from public, app_exec;
