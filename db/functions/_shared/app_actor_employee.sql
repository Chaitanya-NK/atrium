-- The employee record of the signed-in user (null if they have none).
create or replace function app_actor_employee(p_actor_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select id from employees where user_id = p_actor_id;
$$;