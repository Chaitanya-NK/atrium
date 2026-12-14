create or replace function leave_decide(
  p_actor_id uuid,
  p_request_id uuid,
  p_approve boolean,
  p_note text
)
returns table (request_id uuid, status text)
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me       uuid := app_actor_employee(p_actor_id);
  v_request  leave_requests%rowtype;
  v_type     leave_types%rowtype;
  v_year     int;
  v_balance  numeric;
begin
  perform app_require_actor(p_actor_id);

  -- Lock the row: two approvers clicking at once can't both decide it.
  select * into v_request from leave_requests where id = p_request_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'AT422';
  end if;

  if v_request.employee_id = v_me then
    raise exception 'own_request' using errcode = 'AT422';
  end if;

  perform app_require_permission(p_actor_id, 'leave.request.approve', v_request.employee_id);

  if v_request.status <> 'pending' then
    raise exception 'already_decided' using errcode = 'AT422';
  end if;

  if not p_approve and coalesce(trim(p_note), '') = '' then
    raise exception 'note_required' using errcode = 'AT422';
  end if;

  if p_approve then
    select * into v_type from leave_types where id = v_request.leave_type_id;
    v_year := extract(year from v_request.start_date);

    if v_type.is_paid then
      select coalesce(sum(b.accrued - b.used), 0) into v_balance
      from leave_balances b
      where b.employee_id = v_request.employee_id and b.leave_type_id = v_type.id and b.year = v_year;

      if v_request.days > v_balance then
        raise exception 'insufficient_balance' using errcode = 'AT422';
      end if;
    end if;

    insert into leave_balances (employee_id, leave_type_id, year, accrued, used)
    values (v_request.employee_id, v_type.id, v_year, 0, v_request.days)
    on conflict (employee_id, leave_type_id, year)
    do update set used = leave_balances.used + excluded.used;
  end if;

  update leave_requests
  set status        = case when p_approve then 'approved'::leave_request_status else 'rejected' end,
      approver_id   = v_me,
      decided_at    = now(),
      decision_note = nullif(trim(p_note), '')
  where id = p_request_id;

  return query select p_request_id, case when p_approve then 'approved' else 'rejected' end;
end;
$$;