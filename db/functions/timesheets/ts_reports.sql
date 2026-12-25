-- Hours in reports: on a project, across the company, and who to remind. Only submitted and
-- approved weeks count; a draft can still change.

-- A project's hours from p_from to p_to, one row per person who was on it or logged on it.
-- planned: their share of the working hours while they were on it, to the nearest half hour.
-- For the project's lead, and anyone with project.manage or timesheet.report.
create or replace function ts_project_hours(p_actor_id uuid, p_project_id uuid, p_from date, p_to date)
returns table (
  employee_id   uuid,
  name          text,
  title         text,
  photo_version int,
  role          text,
  allocation    int,
  planned       numeric,
  logged        numeric,
  waiting       numeric
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
set jit = off
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  if not exists (select 1 from projects p where p.id = p_project_id) then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  if not project_can_edit(p_actor_id, p_project_id)
     and app_permission_scope(p_actor_id, 'timesheet.report') is distinct from 'all' then
    raise exception 'Not allowed: timesheet.report' using errcode = 'AT403';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 800 then
    raise exception 'range_invalid' using errcode = 'AT422';
  end if;

  return query
  with spans as (
    select m.employee_id,
           greatest(m.joined_on, p_from) as span_from,
           least(coalesce(m.left_on, p_to), p_to) as span_to,
           m.allocation, m.role, m.left_on is null as is_current, m.joined_on
    from project_members m
    where m.project_id = p_project_id
      and m.joined_on <= p_to and (m.left_on is null or m.left_on >= p_from)
  ),
  plan as (
    select s.employee_id,
           sum(round(ts_expected_between(s.employee_id, s.span_from, s.span_to) * s.allocation / 100 * 2) / 2) as planned,
           (array_agg(s.role order by s.is_current desc, s.joined_on desc))[1] as role,
           max(s.allocation) filter (where s.is_current) as allocation
    from spans s
    group by s.employee_id
  ),
  hours as (
    select t.employee_id,
           sum(x.hours) as logged,
           sum(x.hours) filter (where t.status = 'submitted') as waiting
    from timesheet_entries x
    join timesheets t on t.id = x.timesheet_id
    where x.project_id = p_project_id and x.day between p_from and p_to
      and t.status in ('submitted', 'approved')
    group by t.employee_id
  ),
  people as (
    select pl.employee_id from plan pl
    union
    select h.employee_id from hours h
  )
  select e.id, u.name, e.title,
         case when pr.photo_upload_id is not null then pr.photo_version end,
         pl.role, pl.allocation,
         coalesce(pl.planned, 0), coalesce(h.logged, 0), coalesce(h.waiting, 0)
  from people x
  join employees e on e.id = x.employee_id
  join users u     on u.id = e.user_id
  left join employee_profiles pr on pr.employee_id = e.id
  left join plan pl  on pl.employee_id = e.id
  left join hours h  on h.employee_id = e.id
  order by coalesce(h.logged, 0) desc, u.name;
end;
$$;

-- Every submitted or approved hour from p_from to p_to, summed per person, week and row.
-- The report adds these up by project and by person; the CSV lists them.
create or replace function ts_report_lines(p_actor_id uuid, p_from date, p_to date)
returns table (
  employee_id uuid,
  emp_code    text,
  name        text,
  department  text,
  week_start  text,
  status      timesheet_status,
  row_kind    text,
  row_id      uuid,
  code        text,
  row_name    text,
  client      text,
  billable    boolean,
  hours       numeric
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
set jit = off
as $$
#variable_conflict use_column
begin
  perform app_require_scope_all(p_actor_id, 'timesheet.report');
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 400 then
    raise exception 'range_invalid' using errcode = 'AT422';
  end if;

  return query
  select e.id, e.emp_code, u.name, d.name, t.week_start::text, t.status,
         case when x.project_id is not null then 'project' else 'bucket' end,
         coalesce(p.id, b.id), coalesce(p.code, b.code), coalesce(p.name, b.name),
         p.client, coalesce(p.billable, false), sum(x.hours)
  from timesheet_entries x
  join timesheets t  on t.id = x.timesheet_id
  join employees e   on e.id = t.employee_id
  join users u       on u.id = e.user_id
  join departments d on d.id = e.department_id
  left join projects p     on p.id = x.project_id
  left join time_buckets b on b.id = x.bucket_id
  where x.day between p_from and p_to and t.status in ('submitted', 'approved')
  group by e.id, e.emp_code, u.name, d.name, t.week_start, t.status, x.project_id, p.id, b.id
  order by u.name, t.week_start, coalesce(p.code, b.code);
end;
$$;

-- Everyone who worked any of p_from to p_to, with the hours expected of them so far (up to
-- today, in the company's time zone) and each week's sheet: its status, or null when there's
-- none yet.
create or replace function ts_report_people(p_actor_id uuid, p_from date, p_to date)
returns table (
  employee_id uuid,
  emp_code    text,
  name        text,
  title       text,
  department  text,
  expected    numeric,
  weeks       jsonb
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
set jit = off
as $$
#variable_conflict use_column
declare
  v_first_week date := p_from - (extract(isodow from p_from)::int - 1);
  v_until      date := least(p_to, (now() at time zone 'Asia/Kolkata')::date);
begin
  perform app_require_scope_all(p_actor_id, 'timesheet.report');
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 400 then
    raise exception 'range_invalid' using errcode = 'AT422';
  end if;

  return query
  select e.id, e.emp_code, u.name, e.title, d.name,
         case when v_until >= p_from then ts_expected_between(e.id, p_from, v_until) else 0 end,
         (select jsonb_agg(jsonb_build_object(
                   'week_start', w.day::text, 'status', t.status, 'timesheet_id', t.id)
                 order by w.day)
          from (select v_first_week + 7 * i as day
                from generate_series(0, (p_to - v_first_week) / 7) i) w
          left join timesheets t on t.employee_id = e.id and t.week_start = w.day)
  from employees e
  join users u       on u.id = e.user_id
  join departments d on d.id = e.department_id
  where e.archived_at is null
    and e.join_date <= v_until
    and (e.last_working_day is null or e.last_working_day >= p_from)
    and e.status in ('active', 'notice_period', 'exited')
    and ts_expected_between(e.id, p_from, p_to) > 0
  order by u.name;
end;
$$;

-- For the daily job, on a weekday: people who haven't submitted last week, each claimed once,
-- so a second run the same week sends nothing. Last week means the Monday before this one.
create or replace function job_claim_timesheet_reminders(p_today date)
returns table (employee_id uuid, name text, email text, week_start date, draft_hours numeric)
language plpgsql
security definer
set search_path = public, pg_temp
set jit = off
as $$
#variable_conflict use_column
declare
  v_week date := p_today - (extract(isodow from p_today)::int - 1) - 7;
begin
  if extract(isodow from p_today) > 5 then
    return;
  end if;

  return query
  with due as (
    select e.id, u.name, u.email,
           coalesce((select sum(x.hours) from timesheets t join timesheet_entries x on x.timesheet_id = t.id
                     where t.employee_id = e.id and t.week_start = v_week), 0) as draft_hours
    from employees e
    join users u on u.id = e.user_id
    where e.archived_at is null and e.status in ('active', 'notice_period')
      and e.join_date <= v_week + 6
      and not exists (select 1 from timesheets t where t.employee_id = e.id and t.week_start = v_week
                      and t.status in ('submitted', 'approved'))
      and not exists (select 1 from timesheet_reminders r where r.employee_id = e.id and r.week_start = v_week)
      and ts_expected_hours(e.id, v_week) > 0
  ),
  claimed as (
    insert into timesheet_reminders (employee_id, week_start)
    select d.id, v_week from due d
    on conflict do nothing
    returning timesheet_reminders.employee_id
  )
  select d.id, d.name, d.email, v_week, d.draft_hours
  from due d join claimed c on c.employee_id = d.id;
end;
$$;

-- For the daily job: an email that failed to send gives its claim back, so tomorrow's run tries again.
create or replace function job_release_timesheet_reminder(p_employee_id uuid, p_week_start date)
returns void
language sql
security definer
set search_path = public, pg_temp
set jit = off
as $$
  delete from timesheet_reminders r where r.employee_id = p_employee_id and r.week_start = p_week_start;
$$;
