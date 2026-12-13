create or replace function people_get_profile(p_actor_id uuid, p_employee_id uuid)
returns table (
  employee_id uuid,
  name text,
  email text,
  title text,
  department text,
  location text,
  emp_code text,
  join_date text,
  manager_id uuid,
  manager_name text,
  manager_title text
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
  select e.id, u.name, u.email, e.title, d.name, l.name, e.emp_code,
         e.join_date::text,
         m.id, mu.name, m.title
  from employees e
  join users u        on u.id = e.user_id
  join departments d  on d.id = e.department_id
  join locations l    on l.id = e.location_id
  left join employees m on m.id = e.manager_id
  left join users mu    on mu.id = m.user_id
  where e.id = p_employee_id
    and e.archived_at is null;
end;
$$;