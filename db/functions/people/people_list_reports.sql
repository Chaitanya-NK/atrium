create or replace function people_list_reports(p_actor_id uuid, p_manager_id uuid)
returns table (employee_id uuid, name text, title text)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);

  return query
  select e.id, u.name, e.title
  from employees e
  join users u on u.id = e.user_id
  where e.manager_id = p_manager_id
    and e.archived_at is null
    and e.status <> 'exited'
  order by u.name;
end;
$$;