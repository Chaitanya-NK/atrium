create or replace function leave_get_balances(p_actor_id uuid, p_employee_id uuid, p_year int)
returns table (
  leave_type_id uuid,
  code text,
  name text,
  color text,
  accrued numeric,
  used numeric,
  pending numeric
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
  perform app_require_permission(p_actor_id, 'leave.balance.read', v_employee);

  return query
  select lt.id, lt.code, lt.name, lt.color,
         coalesce(b.accrued, 0),
         coalesce(b.used, 0),
         coalesce((
           select sum(r.days) from leave_requests r
           where r.employee_id = v_employee and r.leave_type_id = lt.id
             and r.status = 'pending' and extract(year from r.start_date) = p_year
         ), 0) as pending
  from leave_types lt
  left join leave_balances b
         on b.leave_type_id = lt.id and b.employee_id = v_employee and b.year = p_year
  -- Hide types with nothing in them (e.g. comp off you haven't earned).
  where coalesce(b.accrued, 0) > 0 or coalesce(b.used, 0) > 0
  order by lt.yearly_quota desc, lt.name;
end;
$$;