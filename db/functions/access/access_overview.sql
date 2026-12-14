create or replace function access_list_roles(p_actor_id uuid)
returns table (key text, name text, holder_count int)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_scope_all(p_actor_id, 'access.role.read');
  return query
  select r.key::text, r.name, (select count(*)::int from user_roles ur where ur.role_id = r.id)
  from roles r
  order by r.key;
end;
$$;

create or replace function access_permission_matrix(p_actor_id uuid)
returns table (permission_key text, description text, role_key text, scope text)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_scope_all(p_actor_id, 'access.role.read');
  return query
  select p.key, p.description, r.key::text, rp.scope::text
  from permissions p
  left join role_permissions rp on rp.permission_id = p.id
  left join roles r             on r.id = rp.role_id
  order by p.key, r.key;
end;
$$;

create or replace function access_can_assign(p_actor_id uuid)
returns table (can_assign boolean)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  perform app_require_actor(p_actor_id);
  return query select app_permission_scope(p_actor_id, 'access.role.assign') is not distinct from 'all';
end;
$$;