-- HR's team tools: create, edit and delete teams, and move people in and out. Everyone keeps at
-- most one team, and a team's lead is always one of its members.

-- Moves one person into a team (or out of all teams, with null) and records it on their
-- History tab as a job change. Leading a team they leave: that team has no lead any more.
-- Internal: the functions below check permission first.
create or replace function team_move(p_actor_id uuid, p_employee_id uuid, p_team_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_old uuid;
begin
  select e.team_id into v_old from employees e
  where e.id = p_employee_id and e.status <> 'exited' and e.archived_at is null
  for update;
  if not found then
    raise exception 'employee_not_found' using errcode = 'AT422';
  end if;
  if v_old is not distinct from p_team_id then
    return false;
  end if;

  update teams t set lead_id = null, updated_at = now()
  where t.id = v_old and t.lead_id = p_employee_id;
  update employees e set team_id = p_team_id, updated_at = now() where e.id = p_employee_id;

  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (p_actor_id, 'employee.job_updated', 'employee', p_employee_id,
          jsonb_build_object('changes', jsonb_build_array(jsonb_build_object(
            'field', 'team',
            'from', (select t.name from teams t where t.id = v_old),
            'to', (select t.name from teams t where t.id = p_team_id)))));
  return true;
end;
$$;
revoke execute on function team_move(uuid, uuid, uuid) from public, app_exec;

-- Creates a team (p_team_id null) or changes one. A lead from outside the team moves into it.
create or replace function team_save(
  p_actor_id      uuid,
  p_team_id       uuid,
  p_name          text,
  p_department_id uuid,
  p_lead_id       uuid,
  p_description   text
)
returns table (team_id uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_name        text := btrim(p_name);
  v_description text := nullif(btrim(coalesce(p_description, '')), '');
  v_id          uuid := p_team_id;
  v_before      teams;
begin
  perform app_require_scope_all(p_actor_id, 'team.manage');

  if v_name = '' or char_length(v_name) > 60 then
    raise exception 'name_invalid' using errcode = 'AT422';
  end if;
  if char_length(coalesce(v_description, '')) > 200 then
    raise exception 'description_too_long' using errcode = 'AT422';
  end if;
  if exists (select 1 from teams t where lower(t.name) = lower(v_name)
             and t.id is distinct from p_team_id) then
    raise exception 'name_taken' using errcode = 'AT422';
  end if;
  if not exists (select 1 from departments d where d.id = p_department_id) then
    raise exception 'department_not_found' using errcode = 'AT422';
  end if;
  if p_lead_id is not null and not exists (
    select 1 from employees e where e.id = p_lead_id
      and e.status in ('active', 'notice_period') and e.archived_at is null) then
    raise exception 'lead_not_active' using errcode = 'AT422';
  end if;

  if v_id is null then
    insert into teams (name, department_id, description)
    values (v_name, p_department_id, v_description)
    returning id into v_id;
  else
    select * into v_before from teams t where t.id = v_id for update;
    if not found then
      raise exception 'not_found' using errcode = 'AT422';
    end if;
    update teams t set name = v_name, department_id = p_department_id,
                       description = v_description, updated_at = now()
    where t.id = v_id;
  end if;

  if p_lead_id is not null then
    perform team_move(p_actor_id, p_lead_id, v_id);
  end if;
  update teams t set lead_id = p_lead_id, updated_at = now() where t.id = v_id;

  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (p_actor_id, case when p_team_id is null then 'team.created' else 'team.updated' end,
          'team', v_id,
          jsonb_build_object('name', v_name, 'before',
                             case when v_before.id is not null then to_jsonb(v_before) end));

  return query select v_id;
end;
$$;

-- Deletes a team. Its people stay, without a team; each one's History says so.
create or replace function team_delete(p_actor_id uuid, p_team_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_team teams;
  v_member uuid;
begin
  perform app_require_scope_all(p_actor_id, 'team.manage');

  select * into v_team from teams t where t.id = p_team_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'AT422';
  end if;

  for v_member in select e.id from employees e where e.team_id = p_team_id loop
    perform team_move(p_actor_id, v_member, null);
  end loop;
  delete from teams t where t.id = p_team_id;

  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (p_actor_id, 'team.deleted', 'team', p_team_id, jsonb_build_object('name', v_team.name));
end;
$$;

-- Puts people into a team (p_team_id), or takes them out of their team (null).
-- Returns how many actually moved: someone already there doesn't count.
create or replace function team_set_members(p_actor_id uuid, p_team_id uuid, p_employee_ids uuid[])
returns table (moved int)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_id    uuid;
  v_moved int := 0;
begin
  perform app_require_scope_all(p_actor_id, 'team.manage');

  if p_team_id is not null and not exists (select 1 from teams t where t.id = p_team_id) then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  if coalesce(cardinality(p_employee_ids), 0) = 0 then
    raise exception 'nobody_chosen' using errcode = 'AT422';
  end if;

  foreach v_id in array p_employee_ids loop
    if team_move(p_actor_id, v_id, p_team_id) then
      v_moved := v_moved + 1;
    end if;
  end loop;

  return query select v_moved;
end;
$$;
