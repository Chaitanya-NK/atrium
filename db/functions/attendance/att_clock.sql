-- Clocking in and out, and today's card. "Today" is the date in the policy's time zone.

-- Internal helpers.
create or replace function att_local_today()
returns date
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select (now() at time zone p.time_zone)::date from attendance_policy p;
$$;

-- A wall-clock time on a day in the company's time zone, as a moment.
create or replace function att_local_moment(p_day date, p_time time)
returns timestamptz
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select (p_day + p_time) at time zone p.time_zone from attendance_policy p;
$$;

revoke execute on function att_local_today() from public, app_exec;
revoke execute on function att_local_moment(date, time) from public, app_exec;

-- The person this account belongs to, if they work here now; otherwise AT422 not_an_employee.
create or replace function att_require_worker(p_actor_id uuid)
returns uuid
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_me uuid := app_actor_employee(p_actor_id);
begin
  perform app_require_actor(p_actor_id);
  if v_me is null or not exists (
    select 1 from employees e where e.id = v_me
      and e.status in ('active', 'notice_period') and e.archived_at is null) then
    raise exception 'not_an_employee' using errcode = 'AT422';
  end if;
  return v_me;
end;
$$;
revoke execute on function att_require_worker(uuid) from public, app_exec;

-- Today's card: the record (if any), the shift, and how many past days still need a fix.
-- No rows for someone who doesn't work here now.
create or replace function att_get_today(p_actor_id uuid)
returns table (
  day          text,
  clock_in     timestamptz,
  clock_out    timestamptz,
  mode         text,
  shift_start  text,
  shift_end    text,
  missing_days int,
  pending_fixes int,
  -- Who fix requests go to: the manager, or nobody (then HR decides).
  manager_name text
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
  -- Someone who doesn't work here (an admin-only account, a leaver) has no card: no rows.
  if v_me is null or not exists (
    select 1 from employees e where e.id = v_me
      and e.status in ('active', 'notice_period') and e.archived_at is null) then
    return;
  end if;

  return query
  select v_today::text, a.clock_in, a.clock_out, a.mode::text,
         to_char(p.shift_start, 'HH24:MI'), to_char(p.shift_end, 'HH24:MI'),
         (select count(*)::int from attendance_days d
          where d.employee_id = v_me and d.day < v_today and d.day >= v_today - 60
            and d.clock_out is null
            and not exists (select 1 from attendance_fixes f where f.employee_id = v_me
                              and f.day = d.day and f.status = 'pending')),
         (select count(*)::int from attendance_fixes f
          where f.employee_id = v_me and f.status = 'pending'),
         (select mu.name from employees me join employees m on m.id = me.manager_id
          join users mu on mu.id = m.user_id where me.id = v_me)
  from attendance_policy p
  left join attendance_days a on a.employee_id = v_me and a.day = v_today;
end;
$$;

create or replace function att_clock_in(p_actor_id uuid, p_mode work_mode)
returns table (clock_in timestamptz)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me  uuid := att_require_worker(p_actor_id);
  v_at  timestamptz := clock_timestamp();
begin
  insert into attendance_days (employee_id, day, clock_in, mode)
  values (v_me, att_local_today(), v_at, p_mode)
  on conflict (employee_id, day) do nothing;
  if not found then
    raise exception 'already_clocked_in' using errcode = 'AT422';
  end if;
  return query select v_at;
end;
$$;

create or replace function att_clock_out(p_actor_id uuid)
returns table (clock_out timestamptz)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me    uuid := att_require_worker(p_actor_id);
  v_today date := att_local_today();
  v_at    timestamptz := clock_timestamp();
begin
  update attendance_days a set clock_out = v_at, updated_at = now()
  where a.employee_id = v_me and a.day = v_today and a.clock_out is null;
  if not found then
    if exists (select 1 from attendance_days a where a.employee_id = v_me and a.day = v_today) then
      raise exception 'already_clocked_out' using errcode = 'AT422';
    end if;
    raise exception 'not_clocked_in' using errcode = 'AT422';
  end if;
  return query select v_at;
end;
$$;
