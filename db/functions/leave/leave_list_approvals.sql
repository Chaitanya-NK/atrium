create or replace function leave_list_approvals(p_actor_id uuid)
returns table (
  request_id uuid,
  employee_id uuid,
  employee_name text,
  employee_title text,
  type_name text,
  type_color text,
  start_date text,
  end_date text,
  days numeric,
  reason text,
  requested_at timestamptz,
  balance numeric
)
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
  select r.id, e.id, u.name, e.title, lt.name, lt.color,
         r.start_date::text, r.end_date::text, r.days, r.reason, r.created_at,
         case when lt.is_paid then coalesce((
           select b.accrued - b.used from leave_balances b
           where b.employee_id = e.id and b.leave_type_id = lt.id
             and b.year = extract(year from r.start_date)
         ), 0) end
  from leave_requests r
  join employees e    on e.id = r.employee_id
  join users u        on u.id = e.user_id
  join leave_types lt on lt.id = r.leave_type_id
  where r.status = 'pending'
    and r.employee_id is distinct from v_me
    and app_can_access_employee(p_actor_id, 'leave.request.approve', r.employee_id)
  order by r.start_date;
end;
$$;