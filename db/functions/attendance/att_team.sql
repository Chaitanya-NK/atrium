-- Attendance for managers (their direct reports) and HR (everyone, by month).

-- Your direct reports today, with this month so far.
create or replace function att_team_today(p_actor_id uuid)
returns table (
  employee_id    uuid,
  name           text,
  title          text,
  photo_version  int,
  kind           text,
  mode           text,
  clock_in       timestamptz,
  clock_out      timestamptz,
  label          text,
  leave_until    text,
  month_worked   int,
  month_minutes  int,
  month_missing  int
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me    uuid := app_actor_employee(p_actor_id);
  v_today date := att_local_today();
begin
  perform app_require_actor(p_actor_id);
  if v_me is null then
    return;
  end if;

  return query
  select e.id, u.name, e.title,
         case when p.photo_upload_id is not null then p.photo_version end,
         t.kind, t.mode, t.clock_in, t.clock_out, t.label,
         (select max(r.end_date)::text from leave_requests r
          where r.employee_id = e.id and r.status = 'approved'
            and v_today between r.start_date and r.end_date),
         m.worked, m.minutes, m.missing
  from employees e
  join users u on u.id = e.user_id
  left join employee_profiles p on p.employee_id = e.id
  cross join lateral (
    select x.kind, x.mode, x.clock_in, x.clock_out, x.label
    from att_month(p_actor_id, e.id, v_today) x where x.day = v_today::text) t
  cross join lateral (
    select count(*) filter (where x.kind = 'worked')::int as worked,
           coalesce(sum(x.minutes) filter (where x.kind = 'worked'), 0)::int as minutes,
           count(*) filter (where x.kind = 'missing')::int as missing
    from att_month(p_actor_id, e.id, v_today) x) m
  where e.manager_id = v_me and e.archived_at is null
    and e.status in ('active', 'notice_period') and e.join_date <= v_today
  order by u.name;
end;
$$;

-- Your direct reports' month, one row per person per day: for the month grid.
create or replace function att_team_month(p_actor_id uuid, p_month date)
returns table (employee_id uuid, name text, day text, kind text, mode text, label text)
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
  if v_me is null then
    return;
  end if;

  return query
  select e.id, u.name, x.day, x.kind, x.mode, x.label
  from employees e
  join users u on u.id = e.user_id
  cross join lateral att_month(p_actor_id, e.id, p_month) x
  where e.manager_id = v_me and e.archived_at is null
    and e.status in ('active', 'notice_period')
    and e.join_date <= (date_trunc('month', p_month) + interval '1 month - 1 day')::date
  order by u.name, x.day;
end;
$$;

-- HR's monthly report: one row per person who worked here at any point in the month.
-- p_department_id null: everyone. Needs attendance.read for everyone (HR, the CEO).
create or replace function att_report(p_actor_id uuid, p_month date, p_department_id uuid)
returns table (
  employee_id   uuid,
  emp_code      text,
  name          text,
  department    text,
  working_days  int,
  worked        int,
  office        int,
  remote        int,
  leave_days    int,
  absent        int,
  missing       int,
  total_minutes int
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_first date := date_trunc('month', p_month)::date;
  v_last  date := (date_trunc('month', p_month) + interval '1 month - 1 day')::date;
begin
  perform app_require_scope_all(p_actor_id, 'attendance.read');

  return query
  select e.id, e.emp_code, u.name, d.name,
         -- Days they were expected to work: worked, forgot to clock out, on leave, or absent.
         count(*) filter (where x.kind in ('worked', 'missing', 'open', 'leave', 'absent', 'today'))::int,
         count(*) filter (where x.kind in ('worked', 'missing', 'open'))::int,
         count(*) filter (where x.kind in ('worked', 'missing', 'open') and x.mode = 'office')::int,
         count(*) filter (where x.kind in ('worked', 'missing', 'open') and x.mode = 'remote')::int,
         count(*) filter (where x.kind = 'leave')::int,
         count(*) filter (where x.kind = 'absent')::int,
         count(*) filter (where x.kind = 'missing')::int,
         coalesce(sum(x.minutes) filter (where x.kind = 'worked'), 0)::int
  from employees e
  join users u       on u.id = e.user_id
  join departments d on d.id = e.department_id
  cross join lateral att_month(p_actor_id, e.id, v_first) x
  where (p_department_id is null or e.department_id = p_department_id)
    and e.join_date <= v_last
    and (e.status in ('active', 'notice_period')
         or (e.status = 'exited' and e.last_working_day >= v_first))
  group by e.id, e.emp_code, u.name, d.name
  order by d.name, u.name;
end;
$$;

create or replace function att_report_departments(p_actor_id uuid)
returns table (id uuid, name text)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_scope_all(p_actor_id, 'attendance.read');
  return query select d.id, d.name from departments d order by d.name;
end;
$$;
