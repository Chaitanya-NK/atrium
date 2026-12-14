-- Who I am, and whether I may post announcements. The composer shows only what's allowed.
create or replace function moment_composer_options(p_actor_id uuid)
returns table (employee_id uuid, name text, can_announce boolean)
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
  select e.id, u.name, app_permission_scope(p_actor_id, 'moment.announcement.create') is not null
  from employees e
  join users u on u.id = e.user_id
  where e.id = v_me;
end;
$$;