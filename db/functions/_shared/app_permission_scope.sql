-- The widest scope the user has for a permission, across all their roles. Null = no access.
create or replace function app_permission_scope(p_actor_id uuid, p_permission text)
returns permission_scope
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select max(rp.scope)
  from user_roles ur
  join role_permissions rp on rp.role_id = ur.role_id
  join permissions p       on p.id = rp.permission_id
  where ur.user_id = p_actor_id
    and p.key = p_permission;
$$;