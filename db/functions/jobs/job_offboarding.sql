-- The daily job: everyone whose last working day is over (before p_today, the company's today)
-- leaves now. Safe to run any number of times: a finished exit isn't 'notice_period' any more.
-- Returns who left, for the job's log.
create or replace function job_run_offboarding(p_today date)
returns table (employee_id uuid, name text, last_working_day text)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_due record;
begin
  for v_due in
    select e.id, u.name, e.last_working_day
    from employees e join users u on u.id = e.user_id
    where e.status = 'notice_period' and e.last_working_day < p_today
    order by e.last_working_day, u.name
    for update of e skip locked
  loop
    -- No actor: the system did it. The audit row says who scheduled it (offboarding_scheduled).
    perform hr_finish_exit(v_due.id, null);
    employee_id := v_due.id;
    name := v_due.name;
    last_working_day := v_due.last_working_day::text;
    return next;
  end loop;
end;
$$;
