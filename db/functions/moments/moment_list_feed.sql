create or replace function moment_list_feed(
  p_actor_id uuid, p_before timestamptz, p_before_id uuid, p_limit int
)
returns table (
  id uuid, author_employee_id uuid, author_name text, author_title text, body text,
  created_at text, like_count int, liked_by_me boolean, is_mine boolean
)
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
  select m.id, e.id, u.name, e.title, m.body,
         to_char(m.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
         (select count(*)::int from moment_likes l where l.moment_id = m.id),
         exists (select 1 from moment_likes l where l.moment_id = m.id and l.employee_id = v_me),
         m.author_id = v_me
  from moments m
  join employees e on e.id = m.author_id
  join users u     on u.id = e.user_id
  where p_before is null
     or (m.created_at, m.id) < (p_before, p_before_id)
  order by m.created_at desc, m.id desc
  limit least(greatest(p_limit, 1), 51);
end;
$$;