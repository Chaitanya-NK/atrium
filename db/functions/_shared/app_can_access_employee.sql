-- Can the user use this permission on this particular employee?
create or replace function app_can_access_employee(
  p_actor_id uuid,
  p_permission text,
  p_employee_id uuid
)
returns boolean
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_scope permission_scope := app_permission_scope(p_actor_id, p_permission);
  v_me    uuid := app_actor_employee(p_actor_id);
begin
  if v_scope is null then
    return false;
  elsif v_scope = 'all' then
    return true;
  elsif v_scope = 'department' then
    return exists (
      select 1 from employees target, employees me
      where target.id = p_employee_id and me.id = v_me
        and target.department_id = me.department_id
    );
  elsif v_scope = 'team' then
    return p_employee_id = v_me
        or exists (select 1 from employees where id = p_employee_id and manager_id = v_me);
  else -- 'own'
    return p_employee_id = v_me;
  end if;
end;
$$;