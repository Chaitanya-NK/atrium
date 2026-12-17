-- The History tab: every HR change to one person, newest first, with values before and after
-- (they're in each row's details). Plus their role changes and the day they set up their account.
-- Profile edits they make themselves are on their profile's Activity tab, not here.
-- total: how many entries there are in all, for the tab's count (rows stop at 200).
create or replace function hr_list_employee_history(p_actor_id uuid, p_employee_id uuid)
returns table (
  id                bigint,
  action            text,
  actor_employee_id uuid,
  actor_name        text,
  created_at        timestamptz,
  details           jsonb,
  total             bigint
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_user_id uuid;
begin
  perform app_require_scope_all(p_actor_id, 'employee.manage');

  select e.user_id into v_user_id from employees e where e.id = p_employee_id;
  if not found then
    return;
  end if;

  return query
  select a.id, a.action, ae.id, au.name, a.created_at, a.details, count(*) over ()
  from audit_log a
  left join users au     on au.id = a.actor_id
  left join employees ae on ae.user_id = a.actor_id
  -- An exact list: the History tab knows how to show each of these (EmployeeHistoryAction).
  where (a.entity = 'employee' and a.entity_id = p_employee_id
         and a.action in ('employee.created', 'employee.invite_sent', 'employee.job_updated',
                          'employee.offboarding_scheduled', 'employee.offboarding_changed',
                          'employee.offboarding_cancelled', 'employee.exited'))
     or (a.entity = 'user' and a.entity_id = v_user_id
         and a.action in ('roles.changed', 'auth.invite_accepted'))
  order by a.created_at desc, a.id desc
  limit 200;
end;
$$;
