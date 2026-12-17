-- Everyone still here (working their notice counts), as short options for pickers
-- (kudos, tagging, later: assets, projects).
create or replace function people_list_options(p_actor_id uuid)
returns table (id uuid, name text, title text)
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
  where e.status in ('active', 'notice_period') and e.archived_at is null
  order by u.name;
end;
$$;