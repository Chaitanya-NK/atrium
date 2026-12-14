create or replace function access_list_people(p_actor_id uuid, p_search text)
returns table (
  user_id uuid, employee_id uuid, name text, email text, title text, department_name text, role_keys text[]
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_search text := nullif(btrim(p_search), '');
begin
  perform app_require_scope_all(p_actor_id, 'access.role.read');

  return query
  select u.id, e.id, u.name, u.email, e.title, d.name,
         coalesce((select array_agg(r.key::text order by r.key)
                   from user_roles ur join roles r on r.id = ur.role_id
                   where ur.user_id = u.id), '{}')
  from employees e
  join users u       on u.id = e.user_id
  join departments d on d.id = e.department_id
  where e.archived_at is null
    and (v_search is null
         or u.name     ilike '%' || v_search || '%'
         or u.email    ilike '%' || v_search || '%'
         or e.emp_code ilike '%' || v_search || '%')
  order by u.name
  limit 200;
end;
$$;