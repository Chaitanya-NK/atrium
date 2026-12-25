-- Add a person: a login (status invited, no password yet), their job record and their roles.
-- With a token hash, the invite goes out in the same transaction (hr_send_invite).
-- Nobody can sign in as them until they accept the invite.
create or replace function hr_create_employee(
  p_actor_id      uuid,
  p_name          text,
  p_email         text,
  p_title         text,
  p_department_id uuid,
  p_location_id   uuid,
  p_manager_id    uuid,
  p_join_date     date,
  p_emp_code      text,
  p_role_keys     text[],
  p_token_hash    text,
  p_ttl_days      integer
)
returns table (employee_id uuid, invite_expires_at timestamptz)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_email    text := lower(btrim(p_email));
  v_code     text := upper(btrim(p_emp_code));
  v_roles    text[];
  v_user_id  uuid;
  v_emp_id   uuid;
  v_expires  timestamptz;
begin
  perform app_require_scope_all(p_actor_id, 'employee.manage');

  if exists (select 1 from users u where u.email = v_email) then
    raise exception 'email_taken' using errcode = 'AT422';
  end if;
  if exists (select 1 from employees e where upper(e.emp_code) = v_code) then
    raise exception 'emp_code_taken' using errcode = 'AT422';
  end if;
  if not exists (select 1 from departments d where d.id = p_department_id) then
    raise exception 'department_not_found' using errcode = 'AT422';
  end if;
  if not exists (select 1 from locations l where l.id = p_location_id) then
    raise exception 'location_not_found' using errcode = 'AT422';
  end if;
  if p_manager_id is not null and not exists (
    select 1 from employees m join users mu on mu.id = m.user_id
    where m.id = p_manager_id and m.status = 'active' and m.archived_at is null
      and mu.status = 'active'
  ) then
    raise exception 'manager_not_active' using errcode = 'AT422';
  end if;

  -- Everyone is an employee. Anything more is a role change, which needs the right to assign roles.
  if exists (select 1 from unnest(coalesce(p_role_keys, '{}')) as k
             where k not in (select r.key::text from roles r)) then
    raise exception 'unknown_role' using errcode = 'AT422';
  end if;
  v_roles := array(select distinct k from unnest(coalesce(p_role_keys, '{}') || '{employee}') as k);
  if cardinality(v_roles) > 1
     and app_permission_scope(p_actor_id, 'access.role.assign') is distinct from 'all' then
    raise exception 'roles_not_allowed' using errcode = 'AT422';
  end if;

  insert into users (email, name, status)
  values (v_email, btrim(p_name), 'invited')
  returning id into v_user_id;

  insert into employees (user_id, emp_code, title, department_id, location_id, manager_id, join_date)
  values (v_user_id, v_code, btrim(p_title), p_department_id, p_location_id, p_manager_id, p_join_date)
  returning id into v_emp_id;

  insert into user_roles (user_id, role_id)
  select v_user_id, r.id from roles r where r.key::text = any(v_roles);

  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (p_actor_id, 'employee.created', 'employee', v_emp_id,
          jsonb_build_object('emp_code', v_code, 'email', v_email,
                             'roles', to_jsonb(v_roles), 'invited', p_token_hash is not null));

  -- Someone still to join gets their onboarding checklist, looked after by whoever added them.
  if p_join_date >= (now() at time zone 'Asia/Kolkata')::date then
    perform onboarding_start(v_emp_id, app_actor_employee(p_actor_id));
  end if;

  if p_token_hash is not null then
    select i.expires_at into v_expires
    from hr_send_invite(p_actor_id, v_emp_id, p_token_hash, p_ttl_days) i;
  end if;

  return query select v_emp_id, v_expires;
end;
$$;
