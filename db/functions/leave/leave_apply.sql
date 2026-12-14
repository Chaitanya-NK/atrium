create or replace function leave_apply(
  p_actor_id uuid,
  p_leave_type_id uuid,
  p_start date,
  p_end date,
  p_reason text,
  p_today date
)
returns table (request_id uuid, days numeric)
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_employee  uuid := app_actor_employee(p_actor_id);
  v_type      leave_types%rowtype;
  v_days      numeric;
  v_balance   numeric;
  v_pending   numeric;
  v_id        uuid;
begin
  perform app_require_permission(p_actor_id, 'leave.request.create', v_employee);

  -- One apply at a time per person, so two quick clicks can't both pass the balance check.
  perform pg_advisory_xact_lock(hashtext('leave_apply:' || v_employee::text));

  select * into v_type from leave_types where id = p_leave_type_id;
  if not found then
    raise exception 'unknown_type' using errcode = 'AT422';
  end if;

  if p_end < p_start then
    raise exception 'invalid_dates' using errcode = 'AT422';
  end if;
  if p_start < p_today then
    raise exception 'in_the_past' using errcode = 'AT422';
  end if;
  if extract(year from p_start) <> extract(year from p_end) then
    raise exception 'cross_year' using errcode = 'AT422';
  end if;

  v_days := leave_count_working_days(v_employee, p_start, p_end);
  if v_days = 0 then
    raise exception 'no_working_days' using errcode = 'AT422';
  end if;

  if exists (
    select 1 from leave_requests r
    where r.employee_id = v_employee
      and r.status in ('pending', 'approved')
      and r.start_date <= p_end
      and r.end_date >= p_start
  ) then
    raise exception 'overlap' using errcode = 'AT422';
  end if;

  -- Paid leave needs balance; unpaid leave doesn't.
  if v_type.is_paid then
    select coalesce(sum(b.accrued - b.used), 0) into v_balance
    from leave_balances b
    where b.employee_id = v_employee and b.leave_type_id = v_type.id
      and b.year = extract(year from p_start);

    select coalesce(sum(r.days), 0) into v_pending
    from leave_requests r
    where r.employee_id = v_employee and r.leave_type_id = v_type.id and r.status = 'pending'
      and extract(year from r.start_date) = extract(year from p_start);

    if v_days > v_balance - v_pending then
      raise exception 'insufficient_balance' using errcode = 'AT422';
    end if;
  end if;

  insert into leave_requests (employee_id, leave_type_id, start_date, end_date, days, reason, approver_id)
  values (v_employee, v_type.id, p_start, p_end, v_days, p_reason,
          (select manager_id from employees where id = v_employee))
  returning id into v_id;

  return query select v_id, v_days;
end;
$$;