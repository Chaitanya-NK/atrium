create or replace function home_get_summary(p_actor_id uuid, p_today date)
returns table (
  first_name text,
  leave_available numeric,
  my_pending int,
  approvals_waiting int,
  can_approve boolean,
  next_holiday_date text,
  next_holiday_name text,
  next_leave_start text,
  next_leave_end text,
  next_leave_type text
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me   uuid := app_actor_employee(p_actor_id);
  v_year int  := extract(year from p_today);
begin
  perform app_require_actor(p_actor_id);

  return query
  select
    split_part(u.name, ' ', 1),

    -- Paid days left this year, minus what's already requested.
    coalesce((select sum(b.accrued - b.used)
              from leave_balances b join leave_types lt on lt.id = b.leave_type_id
              where b.employee_id = v_me and b.year = v_year and lt.is_paid), 0)
    - coalesce((select sum(r.days)
                from leave_requests r join leave_types lt on lt.id = r.leave_type_id
                where r.employee_id = v_me and r.status = 'pending' and lt.is_paid
                  and extract(year from r.start_date) = v_year), 0),

    (select count(*)::int from leave_requests r where r.employee_id = v_me and r.status = 'pending'),
    -- Leave, attendance fixes and timesheets: all wait on the same Approvals page.
    (select count(*)::int from leave_list_approvals(p_actor_id))
      + (select count(*)::int from att_list_fix_approvals(p_actor_id))
      + (select count(*)::int from ts_list_approvals(p_actor_id)),
    app_permission_scope(p_actor_id, 'leave.request.approve') is not null,

    nh.date::text, nh.name,
    nl.start_date::text, nl.end_date::text, nl.type_name
  from users u
  left join lateral (
    select h.date, h.name from holidays h
    where h.date >= p_today
      and (h.location_id is null
           or h.location_id = (select location_id from employees where id = v_me))
    order by h.date
    limit 1
  ) nh on true
  left join lateral (
    select r.start_date, r.end_date, lt.name as type_name
    from leave_requests r join leave_types lt on lt.id = r.leave_type_id
    where r.employee_id = v_me and r.status = 'approved' and r.end_date >= p_today
    order by r.start_date
    limit 1
  ) nl on true
  where u.id = p_actor_id;
end;
$$;