-- Changing projects. Managers and HR start them; the lead (or HR) changes one, its team and
-- its milestones. Going over 100% of someone's week is allowed: the app warns, the database
-- doesn't refuse.

-- Creates a project (p_project_id null) or changes one. A new project needs a lead, who joins
-- it with p_lead_allocation; after that the lead must be one of its current members.
create or replace function project_save(
  p_actor_id        uuid,
  p_project_id      uuid,
  p_code            text,
  p_name            text,
  p_description     text,
  p_client          text,
  p_billable        boolean,
  p_status          project_status,
  p_health          project_health,
  p_lead_id         uuid,
  p_lead_allocation int,
  p_start_date      date,
  p_end_date        date
)
returns table (project_id uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_code        text := upper(btrim(coalesce(p_code, '')));
  v_name        text := btrim(coalesce(p_name, ''));
  v_description text := nullif(btrim(coalesce(p_description, '')), '');
  v_client      text := nullif(btrim(coalesce(p_client, '')), '');
  v_id          uuid := p_project_id;
  v_before      projects;
begin
  if p_project_id is null then
    perform app_require_scope_all(p_actor_id, 'project.create');
  else
    perform project_require_edit(p_actor_id, p_project_id);
    select * into v_before from projects p where p.id = p_project_id for update;
  end if;

  if v_code !~ '^[A-Z][A-Z0-9]{1,5}$' then
    raise exception 'code_invalid' using errcode = 'AT422';
  end if;
  if exists (select 1 from projects p where p.code = v_code and p.id is distinct from p_project_id) then
    raise exception 'code_taken' using errcode = 'AT422';
  end if;
  if v_name = '' or char_length(v_name) > 80 then
    raise exception 'name_invalid' using errcode = 'AT422';
  end if;
  if exists (select 1 from projects p where lower(p.name) = lower(v_name)
             and p.id is distinct from p_project_id) then
    raise exception 'name_taken' using errcode = 'AT422';
  end if;
  if char_length(coalesce(v_description, '')) > 300 then
    raise exception 'description_too_long' using errcode = 'AT422';
  end if;
  if char_length(coalesce(v_client, '')) > 80 then
    raise exception 'client_too_long' using errcode = 'AT422';
  end if;
  if coalesce(p_billable, false) and v_client is null then
    raise exception 'billable_needs_client' using errcode = 'AT422';
  end if;
  if p_start_date is null or (p_end_date is not null and p_end_date < p_start_date) then
    raise exception 'dates_invalid' using errcode = 'AT422';
  end if;
  if p_lead_id is null then
    raise exception 'lead_required' using errcode = 'AT422';
  end if;
  if not exists (select 1 from employees e where e.id = p_lead_id
                 and e.status in ('preboarding', 'active', 'notice_period') and e.archived_at is null) then
    raise exception 'lead_not_active' using errcode = 'AT422';
  end if;

  if v_id is null then
    if p_lead_allocation is null or p_lead_allocation not between 5 and 100
       or p_lead_allocation % 5 <> 0 then
      raise exception 'lead_allocation_invalid' using errcode = 'AT422';
    end if;
    insert into projects (code, name, description, client, billable, status, health, lead_id,
                          start_date, end_date, created_by)
    values (v_code, v_name, v_description, v_client, coalesce(p_billable, false),
            coalesce(p_status, 'planning'), coalesce(p_health, 'on_track'), p_lead_id,
            p_start_date, p_end_date, app_actor_employee(p_actor_id))
    returning id into v_id;
    insert into project_members (project_id, employee_id, role, allocation, joined_on)
    values (v_id, p_lead_id, 'Project lead', p_lead_allocation, p_start_date);
  else
    if not exists (select 1 from project_members m where m.project_id = v_id
                   and m.employee_id = p_lead_id and m.left_on is null) then
      raise exception 'lead_not_member' using errcode = 'AT422';
    end if;
    update projects p
    set code = v_code, name = v_name, description = v_description, client = v_client,
        billable = coalesce(p_billable, false), status = coalesce(p_status, p.status),
        health = coalesce(p_health, p.health), lead_id = p_lead_id,
        start_date = p_start_date, end_date = p_end_date, updated_at = now()
    where p.id = v_id;
  end if;

  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (p_actor_id, case when p_project_id is null then 'project.created' else 'project.updated' end,
          'project', v_id,
          jsonb_build_object('code', v_code, 'name', v_name, 'before',
                             case when v_before.id is not null then to_jsonb(v_before) end));

  return query select v_id;
end;
$$;

-- Adds someone to the project, or changes the role or share of someone already on it.
-- Returns their new total across projects, so the app can say if it's over a full week.
create or replace function project_member_save(
  p_actor_id    uuid,
  p_project_id  uuid,
  p_employee_id uuid,
  p_role        text,
  p_allocation  int,
  p_joined_on   date
)
returns table (total_allocation int)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_role text := btrim(coalesce(p_role, ''));
begin
  perform project_require_edit(p_actor_id, p_project_id);

  if exists (select 1 from projects p where p.id = p_project_id and p.status = 'completed') then
    raise exception 'project_completed' using errcode = 'AT422';
  end if;
  if v_role = '' or char_length(v_role) > 40 then
    raise exception 'role_invalid' using errcode = 'AT422';
  end if;
  if p_allocation is null or p_allocation not between 5 and 100 or p_allocation % 5 <> 0 then
    raise exception 'allocation_invalid' using errcode = 'AT422';
  end if;

  if exists (select 1 from project_members m where m.project_id = p_project_id
             and m.employee_id = p_employee_id and m.left_on is null) then
    update project_members m set role = v_role, allocation = p_allocation
    where m.project_id = p_project_id and m.employee_id = p_employee_id and m.left_on is null;
    insert into audit_log (actor_id, action, entity, entity_id, details)
    values (p_actor_id, 'project.member_updated', 'project', p_project_id,
            jsonb_build_object('employee_id', p_employee_id, 'role', v_role, 'allocation', p_allocation));
  else
    if not exists (select 1 from employees e where e.id = p_employee_id
                   and e.status in ('preboarding', 'active', 'notice_period') and e.archived_at is null) then
      raise exception 'employee_not_active' using errcode = 'AT422';
    end if;
    if p_joined_on is null then
      raise exception 'joined_on_required' using errcode = 'AT422';
    end if;
    insert into project_members (project_id, employee_id, role, allocation, joined_on)
    values (p_project_id, p_employee_id, v_role, p_allocation, p_joined_on);
    insert into audit_log (actor_id, action, entity, entity_id, details)
    values (p_actor_id, 'project.member_added', 'project', p_project_id,
            jsonb_build_object('employee_id', p_employee_id, 'role', v_role, 'allocation', p_allocation));
  end if;

  return query select project_allocation(p_employee_id);
end;
$$;

-- Takes someone off the project. They keep it in their history from today, unless they
-- hadn't started yet. The lead can't leave: pick a new lead first.
create or replace function project_member_remove(
  p_actor_id    uuid,
  p_project_id  uuid,
  p_employee_id uuid,
  p_today       date
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_member project_members;
begin
  perform project_require_edit(p_actor_id, p_project_id);

  if exists (select 1 from projects p where p.id = p_project_id and p.lead_id = p_employee_id) then
    raise exception 'lead_cannot_leave' using errcode = 'AT422';
  end if;
  select * into v_member from project_members m
  where m.project_id = p_project_id and m.employee_id = p_employee_id and m.left_on is null
  for update;
  if not found then
    raise exception 'not_member' using errcode = 'AT422';
  end if;

  if v_member.joined_on > p_today then
    delete from project_members m where m.id = v_member.id;
  else
    update project_members m set left_on = p_today where m.id = v_member.id;
  end if;

  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (p_actor_id, 'project.member_removed', 'project', p_project_id,
          jsonb_build_object('employee_id', p_employee_id));
end;
$$;

-- Adds a milestone (p_milestone_id null) or changes one. Marking it done records today.
create or replace function project_milestone_save(
  p_actor_id     uuid,
  p_project_id   uuid,
  p_milestone_id uuid,
  p_name         text,
  p_due_date     date,
  p_status       milestone_status,
  p_today        date
)
returns table (milestone_id uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_name   text := btrim(coalesce(p_name, ''));
  v_status milestone_status := coalesce(p_status, 'upcoming');
  v_id     uuid := p_milestone_id;
begin
  perform project_require_edit(p_actor_id, p_project_id);

  if v_name = '' or char_length(v_name) > 80 then
    raise exception 'name_invalid' using errcode = 'AT422';
  end if;
  if p_due_date is null then
    raise exception 'due_required' using errcode = 'AT422';
  end if;

  if v_id is null then
    insert into project_milestones (project_id, name, due_date, status, done_on)
    values (p_project_id, v_name, p_due_date, v_status,
            case when v_status = 'done' then p_today end)
    returning id into v_id;
  else
    update project_milestones s
    set name = v_name, due_date = p_due_date, status = v_status,
        done_on = case when v_status <> 'done' then null else coalesce(s.done_on, p_today) end
    where s.id = v_id and s.project_id = p_project_id;
    if not found then
      raise exception 'milestone_not_found' using errcode = 'AT422';
    end if;
  end if;

  return query select v_id;
end;
$$;

create or replace function project_milestone_delete(p_actor_id uuid, p_project_id uuid, p_milestone_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform project_require_edit(p_actor_id, p_project_id);
  delete from project_milestones s where s.id = p_milestone_id and s.project_id = p_project_id;
  if not found then
    raise exception 'milestone_not_found' using errcode = 'AT422';
  end if;
end;
$$;
