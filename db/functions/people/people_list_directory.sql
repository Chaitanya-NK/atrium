create or replace function people_list_directory(
  p_actor_id uuid,
  p_search text,
  p_limit int,
  p_offset int
)
returns table (
  employee_id uuid,
  name text,
  email text,
  title text,
  department text,
  location text,
  manager_name text,
  total_count bigint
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
  select e.id, u.name, u.email, e.title, d.name, l.name, mu.name,
         count(*) over ()
  from employees e
  join users u        on u.id = e.user_id
  join departments d  on d.id = e.department_id
  join locations l    on l.id = e.location_id
  left join employees m on m.id = e.manager_id
  left join users mu    on mu.id = m.user_id
  where e.archived_at is null
    and e.status <> 'exited'
    and (
      p_search is null
      or u.name  ilike '%' || p_search || '%'
      or e.title ilike '%' || p_search || '%'
      or d.name  ilike '%' || p_search || '%'
    )
  order by u.name
  limit p_limit offset p_offset;
end;
$$;