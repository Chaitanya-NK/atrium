create or replace function home_list_out_today(p_actor_id uuid, p_today date)
returns table (employee_id uuid, name text, title text, until_date text)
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
  select e.id, u.name, e.title, r.end_date::text
  from leave_requests r
  join employees e on e.id = r.employee_id
  join users u     on u.id = e.user_id
  where r.status = 'approved'
    and p_today between r.start_date and r.end_date
    and e.department_id = (select department_id from employees where id = v_me)
  order by u.name;
end;
$$;