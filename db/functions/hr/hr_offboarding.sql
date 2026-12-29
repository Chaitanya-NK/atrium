-- Offboarding: schedule (or change), cancel, and the exit itself.

-- The exit, for one person. Internal: called by hr_schedule_offboarding (a last day already past)
-- and by job_run_offboarding (the day after). Not for the app login on its own.
--   * sign-in off: user disabled, every session gone, live invite links dead
--   * employment exited and archived: out of the directory, pickers and celebrations
--   * direct reports move to exit_reports_to (or, if that person has left since, to the
--     leaver's own manager)
--   * nothing is deleted
create or replace function hr_finish_exit(p_employee_id uuid, p_actor_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_emp     employees;
  v_heir    uuid;
  v_moved   jsonb;
begin
  select * into v_emp from employees e where e.id = p_employee_id for update;
  if not found or v_emp.status <> 'notice_period' then
    return;
  end if;

  select h.id into v_heir
  from employees h
  where h.id in (v_emp.exit_reports_to, v_emp.manager_id) and h.status in ('active', 'notice_period')
    and h.id <> v_emp.id
  order by h.id = v_emp.exit_reports_to desc
  limit 1;

  select coalesce(jsonb_agg(u.name order by u.name), '[]'::jsonb) into v_moved
  from employees r join users u on u.id = r.user_id
  where r.manager_id = v_emp.id and r.status <> 'exited';

  update employees r set manager_id = v_heir, updated_at = now()
  where r.manager_id = v_emp.id and r.status <> 'exited';

  -- Out of their team, too; a team they led has no lead now.
  update teams t set lead_id = null, updated_at = now() where t.lead_id = v_emp.id;
  -- Off their projects from the last day (kept in history); a project they led needs a new lead.
  update projects p set lead_id = null, updated_at = now() where p.lead_id = v_emp.id;
  update project_members m
  set left_on = greatest(m.joined_on, coalesce(v_emp.last_working_day, current_date))
  where m.employee_id = v_emp.id and m.left_on is null;
  update employees e set status = 'exited', archived_at = now(), team_id = null, updated_at = now()
  where e.id = v_emp.id;

  update users u set status = 'disabled' where u.id = v_emp.user_id;
  delete from sessions s where s.user_id = v_emp.user_id;
  update auth_tokens t set expires_at = least(t.expires_at, now())
  where t.user_id = v_emp.user_id and t.used_at is null;

  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (p_actor_id, 'employee.exited', 'employee', v_emp.id,
          jsonb_build_object(
            'last_working_day', v_emp.last_working_day,
            'reports_moved', v_moved,
            'reports_to', (select u.name from employees h join users u on u.id = h.user_id
                           where h.id = v_heir)));
end;
$$;
revoke execute on function hr_finish_exit(uuid, uuid) from public, app_exec;

-- HR schedules someone's exit, or changes a scheduled one. p_today is the company's today.
-- A last day before today finishes the exit at once (recording a leaver after the fact).
create or replace function hr_schedule_offboarding(
  p_actor_id     uuid,
  p_employee_id  uuid,
  p_last_day     date,
  p_reason       exit_reason,
  p_reports_to   uuid,
  p_note         text,
  p_today        date
)
returns table (exited boolean)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_emp       employees;
  v_user      users;
  v_has_team  boolean;
  v_note      text := nullif(btrim(p_note), '');
begin
  perform app_require_scope_all(p_actor_id, 'employee.manage');

  select * into v_emp from employees e where e.id = p_employee_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  if v_emp.status = 'exited' then
    raise exception 'employee_exited' using errcode = 'AT422';
  end if;
  select * into v_user from users u where u.id = v_emp.user_id;
  if v_user.id = p_actor_id then
    raise exception 'cannot_offboard_self' using errcode = 'AT422';
  end if;
  if p_last_day < v_emp.join_date then
    raise exception 'last_day_before_join' using errcode = 'AT422';
  end if;
  if char_length(v_note) > 1000 then
    raise exception 'note_too_long' using errcode = 'AT422';
  end if;

  -- Someone has to take over the team: a person who has joined, isn't leaving, and isn't
  -- inside the leaver's own reporting line (they'd end up reporting to themselves).
  v_has_team := exists (select 1 from employees r where r.manager_id = v_emp.id and r.status <> 'exited');
  if v_has_team then
    if p_reports_to is null then
      raise exception 'reports_need_manager' using errcode = 'AT422';
    end if;
    if not exists (
      select 1 from employees m join users mu on mu.id = m.user_id
      where m.id = p_reports_to and m.status = 'active' and m.archived_at is null
        and mu.status = 'active'
    ) then
      raise exception 'manager_not_active' using errcode = 'AT422';
    end if;
    if p_reports_to = v_emp.id or exists (
      with recursive line as (
        select m.id, m.manager_id from employees m where m.id = p_reports_to
        union
        select e.id, e.manager_id from employees e join line l on e.id = l.manager_id
      )
      select 1 from line where line.id = v_emp.id
    ) then
      raise exception 'reports_to_in_team' using errcode = 'AT422';
    end if;
  end if;

  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (p_actor_id,
          case when v_emp.status = 'notice_period' then 'employee.offboarding_changed'
               else 'employee.offboarding_scheduled' end,
          'employee', v_emp.id,
          jsonb_build_object(
            'changes', (
              select coalesce(jsonb_agg(jsonb_build_object('field', c.field, 'from', c.old_value,
                                                           'to', c.new_value) order by c.ord), '[]')
              from (values
                (1, 'last_working_day', v_emp.last_working_day::text, p_last_day::text),
                (2, 'exit_reason', v_emp.exit_reason::text, p_reason::text),
                (3, 'reports_to',
                    (select u.name from employees m join users u on u.id = m.user_id where m.id = v_emp.exit_reports_to),
                    (select u.name from employees m join users u on u.id = m.user_id
                     where m.id = case when v_has_team then p_reports_to end))
              ) as c(ord, field, old_value, new_value)
              where c.old_value is distinct from c.new_value)));

  update employees e set
    status           = 'notice_period',
    last_working_day = p_last_day,
    exit_reason      = p_reason,
    exit_note        = v_note,
    exit_reports_to  = case when v_has_team then p_reports_to end,
    updated_at       = now()
  where e.id = v_emp.id;

  if p_last_day < p_today then
    perform hr_finish_exit(v_emp.id, p_actor_id);
    return query select true;
  else
    return query select false;
  end if;
end;
$$;

-- HR calls it off: back to Active, as if it had never been scheduled (the audit log remembers).
create or replace function hr_cancel_offboarding(p_actor_id uuid, p_employee_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_emp employees;
begin
  perform app_require_scope_all(p_actor_id, 'employee.manage');

  select * into v_emp from employees e where e.id = p_employee_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  if v_emp.status <> 'notice_period' then
    raise exception 'not_leaving' using errcode = 'AT422';
  end if;

  update employees e set
    status = 'active', last_working_day = null, exit_reason = null, exit_note = null,
    exit_reports_to = null, updated_at = now()
  where e.id = v_emp.id;
  -- Their letters (unsent) and personal address were for this exit only.
  delete from exit_letters l where l.employee_id = v_emp.id and l.sent_at is null;
  delete from exit_contacts c where c.employee_id = v_emp.id;

  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (p_actor_id, 'employee.offboarding_cancelled', 'employee', v_emp.id,
          jsonb_build_object('last_working_day', v_emp.last_working_day));
end;
$$;
