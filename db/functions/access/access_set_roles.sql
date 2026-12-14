create or replace function access_set_roles(p_actor_id uuid, p_user_id uuid, p_role_keys text[])
returns table (role_keys text[])
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_wanted  role_key[];
  v_before  role_key[];
  v_added   text[];
  v_removed text[];
begin
  perform app_require_scope_all(p_actor_id, 'access.role.assign');
  -- One role change at a time: two admins can't each remove "the other, last" admin.
  perform pg_advisory_xact_lock(hashtext('access_set_roles'));

  if not exists (select 1 from users where id = p_user_id) then
    raise exception 'not_found' using errcode = 'AT422';
  end if;

  if exists (select 1 from unnest(coalesce(p_role_keys, '{}')) as k
             where k not in (select r.key::text from roles r)) then
    raise exception 'unknown_role' using errcode = 'AT422';
  end if;
  v_wanted := array(select distinct k::role_key from unnest(p_role_keys) as k);

  if not ('employee' = any(v_wanted)) then
    raise exception 'employee_required' using errcode = 'AT422';
  end if;

  v_before := array(select r.key from user_roles ur join roles r on r.id = ur.role_id
                    where ur.user_id = p_user_id);

  if 'admin' = any(v_before) and not ('admin' = any(v_wanted)) then
    if p_user_id = p_actor_id then
      raise exception 'own_admin' using errcode = 'AT422';
    end if;
    if not exists (select 1 from user_roles ur join roles r on r.id = ur.role_id
                   where r.key = 'admin' and ur.user_id <> p_user_id) then
      raise exception 'last_admin' using errcode = 'AT422';
    end if;
  end if;

  v_added   := array(select k::text from unnest(v_wanted) as k except select k::text from unnest(v_before) as k);
  v_removed := array(select k::text from unnest(v_before) as k except select k::text from unnest(v_wanted) as k);

  delete from user_roles ur
  using roles r
  where ur.role_id = r.id and ur.user_id = p_user_id and r.key::text = any(v_removed);

  insert into user_roles (user_id, role_id)
  select p_user_id, r.id from roles r where r.key::text = any(v_added);

  if cardinality(v_added) + cardinality(v_removed) > 0 then
    insert into audit_log (actor_id, action, entity, entity_id, details)
    values (p_actor_id, 'roles.changed', 'user', p_user_id,
            jsonb_build_object('added', to_jsonb(v_added), 'removed', to_jsonb(v_removed)));
  end if;

  return query
  select array(select r.key::text from user_roles ur join roles r on r.id = ur.role_id
               where ur.user_id = p_user_id order by r.key);
end;
$$;