create or replace function app_require_permission(
  p_actor_id uuid,
  p_permission text,
  p_employee_id uuid
)
returns void
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  perform app_require_actor(p_actor_id);
  if not app_can_access_employee(p_actor_id, p_permission, p_employee_id) then
    raise exception 'Not allowed: %', p_permission using errcode = 'AT403';
  end if;
end;
$$;