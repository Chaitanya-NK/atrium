-- Weekdays between two dates (inclusive), minus non-optional holidays for the employee's location.
create or replace function leave_count_working_days(p_employee_id uuid, p_start date, p_end date)
returns numeric
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select count(*)::numeric
  from generate_series(p_start, p_end, interval '1 day') as d(day)
  where extract(isodow from d.day) < 6
    and not exists (
      select 1 from holidays h
      where h.date = d.day::date
        and h.is_optional = false
        and (h.location_id is null
             or h.location_id = (select location_id from employees where id = p_employee_id))
    );
$$;