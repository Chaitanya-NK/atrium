-- Someone's own timesheet: read a week, save it, submit it, and their recent weeks.

-- The viewer's week starting p_week_start (a Monday). A week that hasn't been touched comes
-- back as a draft with no hours. Zero rows for someone who isn't an employee.
create or replace function ts_week_get(p_actor_id uuid, p_week_start date)
returns table (
  week_start   text,
  status       timesheet_status,
  return_note  text,
  submitted_at text,
  decided_at   text,
  decided_by   text,
  manager_name text,
  expected     numeric,
  days         jsonb,
  rows         jsonb,
  buckets      jsonb
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
set jit = off
as $$
#variable_conflict use_column
declare
  v_me uuid := app_actor_employee(p_actor_id);
  v_ts timesheets;
begin
  perform app_require_actor(p_actor_id);
  if v_me is null or extract(isodow from p_week_start) <> 1 then
    return;
  end if;
  select * into v_ts from timesheets t where t.employee_id = v_me and t.week_start = p_week_start;

  return query
  select p_week_start::text,
         coalesce(v_ts.status, 'draft'),
         v_ts.return_note,
         to_char(v_ts.submitted_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
         to_char(v_ts.decided_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
         (select u.name from employees d join users u on u.id = d.user_id where d.id = v_ts.decided_by),
         (select u.name from employees e join employees m on m.id = e.manager_id
                        join users u on u.id = m.user_id where e.id = v_me),
         ts_expected_hours(v_me, p_week_start),
         (select jsonb_agg(jsonb_build_object('day', w.day::text, 'kind', w.kind, 'label', w.label) order by w.day)
          from ts_week_days(v_me, p_week_start) w),
         ts_week_rows(v_ts.id, v_me, p_week_start),
         (select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'code', b.code, 'name', b.name) order by b.sort), '[]'::jsonb)
          from time_buckets b where b.active);
end;
$$;

-- Saves the viewer's week: p_entries replaces every hour in it.
--   [{"project_id": "…", "day": "2026-12-21", "hours": 5}, {"bucket_id": "…", "day": …, "hours": …}]
-- Only a draft or a sent-back week can change, and not a week that hasn't started yet.
-- Returns the week's total.
create or replace function ts_week_save(p_actor_id uuid, p_week_start date, p_entries jsonb, p_today date)
returns table (total numeric)
language plpgsql
security definer
set search_path = public, pg_temp
set jit = off
as $$
#variable_conflict use_column
declare
  v_me    uuid := app_actor_employee(p_actor_id);
  v_ts    timesheets;
  v_bad   text;
begin
  perform app_require_actor(p_actor_id);
  if v_me is null then
    raise exception 'not_employee' using errcode = 'AT422';
  end if;
  if p_week_start is null or extract(isodow from p_week_start) <> 1 then
    raise exception 'week_invalid' using errcode = 'AT422';
  end if;
  if p_week_start > p_today then
    raise exception 'week_future' using errcode = 'AT422';
  end if;
  if jsonb_typeof(p_entries) is distinct from 'array' then
    raise exception 'entries_invalid' using errcode = 'AT422';
  end if;

  insert into timesheets (employee_id, week_start) values (v_me, p_week_start)
  on conflict (employee_id, week_start) do nothing;
  select * into v_ts from timesheets t where t.employee_id = v_me and t.week_start = p_week_start for update;
  if v_ts.status not in ('draft', 'returned') then
    raise exception 'week_locked' using errcode = 'AT422';
  end if;

  drop table if exists ts_incoming;
  create temp table ts_incoming on commit drop as
  select nullif(e ->> 'project_id', '')::uuid as project_id,
         nullif(e ->> 'bucket_id', '')::uuid as bucket_id,
         (e ->> 'day')::date as day,
         (e ->> 'hours')::numeric as hours
  from jsonb_array_elements(p_entries) e;
  delete from ts_incoming i where i.hours = 0;

  select case
    when exists (select 1 from ts_incoming i where (i.project_id is null) = (i.bucket_id is null) or i.day is null)
      then 'entries_invalid'
    when exists (select 1 from ts_incoming i where i.day not between p_week_start and p_week_start + 6)
      then 'day_outside_week'
    when exists (select 1 from ts_incoming i
                 where i.hours is null or i.hours < 0 or i.hours > 24 or i.hours * 2 <> trunc(i.hours * 2))
      then 'hours_invalid'
    when exists (select 1 from ts_incoming i group by i.day having sum(i.hours) > 24)
      then 'day_over_24'
    when exists (select 1 from ts_incoming i
                 join ts_week_days(v_me, p_week_start) w on w.day = i.day
                 where w.kind in ('holiday', 'leave', 'none'))
      then 'day_not_open'
    when exists (select 1 from ts_incoming i where i.project_id is not null and not exists (
                   select 1 from project_members m
                   where m.project_id = i.project_id and m.employee_id = v_me
                     and m.joined_on <= p_week_start + 6 and (m.left_on is null or m.left_on >= p_week_start)))
      then 'project_not_yours'
    when exists (select 1 from ts_incoming i where i.bucket_id is not null and not exists (
                   select 1 from time_buckets b where b.id = i.bucket_id and b.active))
      then 'bucket_invalid'
    when exists (select 1 from ts_incoming i group by i.project_id, i.bucket_id, i.day having count(*) > 1)
      then 'entries_invalid'
  end into v_bad;
  if v_bad is not null then
    raise exception '%', v_bad using errcode = 'AT422';
  end if;

  delete from timesheet_entries x where x.timesheet_id = v_ts.id;
  insert into timesheet_entries (timesheet_id, project_id, bucket_id, day, hours)
  select v_ts.id, i.project_id, i.bucket_id, i.day, i.hours from ts_incoming i;
  update timesheets t set updated_at = now() where t.id = v_ts.id;

  return query select coalesce(sum(i.hours), 0) from ts_incoming i;
end;
$$;

-- Sends the viewer's week to their manager. Needs at least one hour.
create or replace function ts_week_submit(p_actor_id uuid, p_week_start date)
returns table (total numeric)
language plpgsql
security definer
set search_path = public, pg_temp
set jit = off
as $$
#variable_conflict use_column
declare
  v_me    uuid := app_actor_employee(p_actor_id);
  v_ts    timesheets;
  v_total numeric;
begin
  perform app_require_actor(p_actor_id);
  select * into v_ts from timesheets t where t.employee_id = v_me and t.week_start = p_week_start for update;
  if not found then
    raise exception 'week_empty' using errcode = 'AT422';
  end if;
  if v_ts.status not in ('draft', 'returned') then
    raise exception 'week_locked' using errcode = 'AT422';
  end if;
  select coalesce(sum(x.hours), 0) into v_total from timesheet_entries x where x.timesheet_id = v_ts.id;
  if v_total = 0 then
    raise exception 'week_empty' using errcode = 'AT422';
  end if;

  update timesheets t set status = 'submitted', submitted_at = now(), updated_at = now()
  where t.id = v_ts.id;
  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (p_actor_id, 'timesheet.submitted', 'timesheet', v_ts.id,
          jsonb_build_object('week_start', p_week_start, 'hours', v_total));
  return query select v_total;
end;
$$;

-- The viewer's latest weeks that have a sheet, newest first.
create or replace function ts_my_weeks(p_actor_id uuid, p_limit int)
returns table (week_start text, status timesheet_status, total numeric, return_note text,
               decided_by text, decided_at text)
language plpgsql
stable
security definer
set search_path = public, pg_temp
set jit = off
as $$
#variable_conflict use_column
declare
  v_me uuid := app_actor_employee(p_actor_id);
begin
  perform app_require_actor(p_actor_id);

  return query
  select t.week_start::text, t.status,
         coalesce((select sum(x.hours) from timesheet_entries x where x.timesheet_id = t.id), 0),
         t.return_note, u.name,
         to_char(t.decided_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
  from timesheets t
  left join employees d on d.id = t.decided_by
  left join users u on u.id = d.user_id
  where t.employee_id = v_me
  order by t.week_start desc
  limit least(greatest(coalesce(p_limit, 6), 1), 26);
end;
$$;
