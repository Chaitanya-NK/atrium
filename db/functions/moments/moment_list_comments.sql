create or replace function moment_list_comments(p_actor_id uuid, p_moment_id uuid)
returns table (id uuid, author_employee_id uuid, author_name text, body text, created_at text, is_mine boolean)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me uuid := app_actor_employee(p_actor_id);
begin
  perform app_require_actor(p_actor_id);

  return query
  select c.id, e.id, u.name, c.body,
         to_char(c.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
         c.author_id = v_me
  from moment_comments c
  join employees e on e.id = c.author_id
  join users u     on u.id = e.user_id
  where c.moment_id = p_moment_id
  order by c.created_at, c.id
  limit 500;
end;
$$;