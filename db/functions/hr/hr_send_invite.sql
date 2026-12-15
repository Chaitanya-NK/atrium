-- Send (or send again) the invite for someone who hasn't set up sign-in yet.
-- A new link switches off any earlier one, so only the latest email works.
-- Returns what the invite email shows.
create or replace function hr_send_invite(
  p_actor_id    uuid,
  p_employee_id uuid,
  p_token_hash  text,
  p_ttl_days    integer
)
returns table (
  user_id      uuid,
  name         text,
  email        text,
  title        text,
  department   text,
  location     text,
  manager_name text,
  join_date    text,
  inviter_name text,
  expires_at   timestamptz
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_emp     employees;
  v_user    users;
  v_expires timestamptz := now() + make_interval(days => p_ttl_days);
begin
  perform app_require_scope_all(p_actor_id, 'employee.manage');

  select * into v_emp from employees e where e.id = p_employee_id;
  if not found or v_emp.status = 'exited' then
    raise exception 'not_found' using errcode = 'AT422';
  end if;

  select * into v_user from users u where u.id = v_emp.user_id for update;
  if v_user.status <> 'invited' then
    raise exception 'already_joined' using errcode = 'AT422';
  end if;

  update auth_tokens t set expires_at = least(t.expires_at, now())
  where t.user_id = v_user.id and t.purpose = 'invite' and t.used_at is null;

  insert into auth_tokens (user_id, purpose, token_hash, expires_at, created_by)
  values (v_user.id, 'invite', p_token_hash, v_expires, p_actor_id);

  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (p_actor_id, 'employee.invite_sent', 'employee', v_emp.id,
          jsonb_build_object('expires_at', v_expires));

  return query
  select v_user.id, v_user.name, v_user.email, v_emp.title, d.name, l.name, mu.name,
         v_emp.join_date::text, au.name, v_expires
  from departments d
  join locations l on l.id = v_emp.location_id
  left join employees m on m.id = v_emp.manager_id
  left join users mu    on mu.id = m.user_id
  left join users au    on au.id = p_actor_id
  where d.id = v_emp.department_id;
end;
$$;
