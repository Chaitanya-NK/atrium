create or replace function leave_list_requests(p_actor_id uuid, p_employee_id uuid, p_year int)
returns table (
  request_id uuid,
  type_name text,
  type_color text,
  start_date text,
  end_date text,
  days numeric,
  reason text,
  status text,
  approver_name text,
  decision_note text
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_employee uuid := coalesce(p_employee_id, app_actor_employee(p_actor_id));
begin
  perform app_require_permission(p_actor_id, 'leave.request.read', v_employee);

  return query
  select r.id, lt.name, lt.color, r.start_date::text, r.end_date::text, r.days, r.reason,
         r.status::text, au.name, r.decision_note
  from leave_requests r
  join leave_types lt   on lt.id = r.leave_type_id
  left join employees a on a.id = r.approver_id
  left join users au    on au.id = a.user_id
  where r.employee_id = v_employee
    and (extract(year from r.start_date) = p_year or extract(year from r.end_date) = p_year)
  order by r.start_date desc;
end;
$$;