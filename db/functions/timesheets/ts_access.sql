-- Shared pieces for the timesheet functions. Internal: not for the app login on its own.

-- Timesheet functions run with jit = off: the planner thinks these day-by-day queries are
-- big, and compiling them takes far longer (about 150 ms a call) than running them (about 2 ms).

-- Every day from p_from to p_to for someone, and what each one is:
--   work     a working day: expected to hold day_hours
--   weekend  not a working day; hours are still allowed
--   holiday  a holiday at their office: filled in, can't hold hours
--   leave    approved leave: filled in, can't hold hours
--   none     before they joined or after they left
create or replace function ts_days(p_employee_id uuid, p_from date, p_to date)
returns table (day date, kind text, label text)
language sql
stable
security definer
set search_path = public, pg_temp
set jit = off
as $$
  -- Whole days as integers: generate_series over dates and an interval goes through
  -- timestamps with time zones, which is many times slower.
  select d.day,
         case
           when d.day < e.join_date or (e.last_working_day is not null and d.day > e.last_working_day) then 'none'
           when h.name is not null then 'holiday'
           when lv.type_name is not null then 'leave'
           when not (extract(isodow from d.day)::int = any(pol.work_days)) then 'weekend'
           else 'work'
         end,
         coalesce(h.name, lv.type_name)
  from employees e
  cross join attendance_policy pol
  cross join lateral (select p_from + i as day from generate_series(0, p_to - p_from) i) d
  left join lateral (
    select ho.name from holidays ho
    where ho.date = d.day and not ho.is_optional
      and (ho.location_id = e.location_id or ho.location_id is null)
    limit 1) h on true
  left join lateral (
    select lt.name as type_name from leave_requests r join leave_types lt on lt.id = r.leave_type_id
    where r.employee_id = e.id and r.status = 'approved' and d.day between r.start_date and r.end_date
    limit 1) lv on true
  where e.id = p_employee_id
  order by d.day;
$$;
revoke execute on function ts_days(uuid, date, date) from public, app_exec;

-- The seven days of someone's week.
create or replace function ts_week_days(p_employee_id uuid, p_week_start date)
returns table (day date, kind text, label text)
language sql
stable
security definer
set search_path = public, pg_temp
set jit = off
as $$
  select * from ts_days(p_employee_id, p_week_start, p_week_start + 6);
$$;
revoke execute on function ts_week_days(uuid, date) from public, app_exec;

-- Hours expected from p_from to p_to: day_hours for each working day.
create or replace function ts_expected_between(p_employee_id uuid, p_from date, p_to date)
returns numeric
language sql
stable
security definer
set search_path = public, pg_temp
set jit = off
as $$
  select coalesce(count(*) filter (where w.kind = 'work'), 0) * (select day_hours from attendance_policy)
  from ts_days(p_employee_id, p_from, p_to) w;
$$;
revoke execute on function ts_expected_between(uuid, date, date) from public, app_exec;

-- Hours the week is expected to hold: day_hours for each working day.
create or replace function ts_expected_hours(p_employee_id uuid, p_week_start date)
returns numeric
language sql
stable
security definer
set search_path = public, pg_temp
set jit = off
as $$
  select coalesce(count(*) filter (where w.kind = 'work'), 0) * (select day_hours from attendance_policy)
  from ts_week_days(p_employee_id, p_week_start) w;
$$;
revoke execute on function ts_expected_hours(uuid, date) from public, app_exec;

-- The rows of someone's week, with hours by day:
--   their projects that week (on the team at some point in it, and planning or active), and
--   any project or bucket that already has hours. planned: their share of the expected hours,
--   to the nearest half hour; null for internal time.
create or replace function ts_week_rows(p_timesheet_id uuid, p_employee_id uuid, p_week_start date)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
set jit = off
as $$
  with expected as (select ts_expected_hours(p_employee_id, p_week_start) as hours),
  member as (
    select m.project_id, string_agg(distinct m.role, ', ') as role, max(m.allocation) as allocation
    from project_members m
    where m.employee_id = p_employee_id
      and m.joined_on <= p_week_start + 6 and (m.left_on is null or m.left_on >= p_week_start)
    group by m.project_id
  ),
  project_rows as (
    select p.id, p.code, p.name, p.billable, mb.role, mb.allocation
    from projects p
    left join member mb on mb.project_id = p.id
    where (mb.project_id is not null and p.status in ('planning', 'active'))
       or exists (select 1 from timesheet_entries x where x.timesheet_id = p_timesheet_id and x.project_id = p.id)
  ),
  bucket_rows as (
    select b.id, b.code, b.name, b.sort from time_buckets b
    where exists (select 1 from timesheet_entries x where x.timesheet_id = p_timesheet_id and x.bucket_id = b.id)
  ),
  hours as (
    select coalesce(x.project_id, x.bucket_id) as row_id,
           jsonb_object_agg(x.day::text, x.hours) as by_day, sum(x.hours) as total
    from timesheet_entries x where x.timesheet_id = p_timesheet_id
    group by coalesce(x.project_id, x.bucket_id)
  )
  select coalesce(jsonb_agg(r.row order by r.kind_sort, r.sort_key), '[]'::jsonb)
  from (
    select 0 as kind_sort, pr.code as sort_key, jsonb_build_object(
             'kind', 'project', 'id', pr.id, 'code', pr.code, 'name', pr.name,
             'billable', pr.billable, 'role', pr.role, 'allocation', pr.allocation,
             'planned', case when pr.allocation is not null
                             then round((select hours from expected) * pr.allocation / 100 * 2) / 2 end,
             'hours', coalesce(h.by_day, '{}'::jsonb), 'total', coalesce(h.total, 0)) as row
    from project_rows pr left join hours h on h.row_id = pr.id
    union all
    select 1, lpad(br.sort::text, 4, '0'), jsonb_build_object(
             'kind', 'bucket', 'id', br.id, 'code', br.code, 'name', br.name,
             'billable', false, 'role', null, 'allocation', null, 'planned', null,
             'hours', coalesce(h.by_day, '{}'::jsonb), 'total', coalesce(h.total, 0))
    from bucket_rows br left join hours h on h.row_id = br.id
  ) r;
$$;
revoke execute on function ts_week_rows(uuid, uuid, date) from public, app_exec;
