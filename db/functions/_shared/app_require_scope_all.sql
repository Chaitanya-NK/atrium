-- For permissions that aren't about a specific employee (announcements, role admin):
-- the actor must hold the permission with scope 'all'.
create or replace function app_require_scope_all(p_actor_id uuid, p_permission text)
returns void
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  perform app_require_actor(p_actor_id);
  if app_permission_scope(p_actor_id, p_permission) is distinct from 'all' then
    raise exception 'Not allowed: %', p_permission using errcode = 'AT403';
  end if;
end;
$$;