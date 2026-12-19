-- One person's month, a row per day, with what the day was:
--   worked   clocked in and out          open     clocked in today, not out yet
--   missing  a past day with no clock-out holiday  a holiday at their office
--   leave    approved leave              weekend  not a working day
--   absent   a past working day with nothing        today    today, not clocked in yet
--   upcoming a day still to come         none     before they joined or after they left
-- A record beats everything: someone who works on a holiday has worked.
create or replace function att_month(p_actor_id uuid, p_employee_id uuid, p_month date)
returns table (
  day        text,
  kind       text,
  mode       text,
  clock_in   timestamptz,
  clock_out  timestamptz,
  minutes    int,
  label      text,
  fix_status text
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me     uuid := app_actor_employee(p_actor_id);
  v_emp    uuid := coalesce(p_employee_id, v_me);
  v_today  date := att_local_today();
  v_first  date := date_trunc('month', p_month)::date;
  v_e      employees%rowtype;
  v_days   int[];
begin
  perform app_require_actor(p_actor_id);
  if v_emp is null then
    return; -- an account with no employee record has no attendance
  end if;
  if v_emp is distinct from v_me then
    perform app_require_permission(p_actor_id, 'attendance.read', v_emp);
  end if;
  select * into v_e from employees e where e.id = v_emp;
  select p.work_days into v_days from attendance_policy p;

  return query
  select d::date::text,
         case
           when a.id is not null and a.clock_out is not null then 'worked'
           when a.id is not null and d = v_today then 'open'
           when a.id is not null then 'missing'
           when d < v_e.join_date or (v_e.last_working_day is not null and d > v_e.last_working_day
                                      and v_e.status = 'exited') then 'none'
           when h.name is not null then 'holiday'
           when lv.type_name is not null then 'leave'
           when not (extract(isodow from d)::int = any(v_days)) then 'weekend'
           when d < v_today then 'absent'
           when d = v_today then 'today'
           else 'upcoming'
         end,
         a.mode::text, a.clock_in, a.clock_out,
         case when a.clock_out is not null
              then (extract(epoch from a.clock_out - a.clock_in) / 60)::int end,
         coalesce(h.name, lv.type_name),
         fx.status::text
  from generate_series(v_first, (v_first + interval '1 month - 1 day')::date, interval '1 day') d
  left join attendance_days a on a.employee_id = v_emp and a.day = d::date
  left join lateral (
    select ho.name from holidays ho
    where ho.date = d::date and not ho.is_optional
      and (ho.location_id = v_e.location_id or ho.location_id is null)
    limit 1) h on true
  left join lateral (
    select lt.name as type_name from leave_requests r join leave_types lt on lt.id = r.leave_type_id
    where r.employee_id = v_emp and r.status = 'approved'
      and d::date between r.start_date and r.end_date
    limit 1) lv on true
  left join lateral (
    select f.status from attendance_fixes f
    where f.employee_id = v_emp and f.day = d::date and f.status <> 'cancelled'
    order by f.created_at desc limit 1) fx on true
  order by d;
end;
$$;
