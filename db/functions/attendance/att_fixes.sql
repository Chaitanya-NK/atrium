-- Fix requests: a person asks to set a past day's times (a missed clock-out, a day they forgot
-- to clock in); their manager, or HR, approves it and the day takes those times.

-- How far back a day can be fixed.
create or replace function att_fix_window_days()
returns int
language sql
immutable
as $$ select 60 $$;

create or replace function att_request_fix(
  p_actor_id  uuid,
  p_day       date,
  p_clock_in  time,
  p_clock_out time,
  p_mode      work_mode,
  p_reason    text
)
returns table (fix_id uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me     uuid := att_require_worker(p_actor_id);
  v_today  date := att_local_today();
  v_join   date;
  v_in     timestamptz;
  v_out    timestamptz;
  v_reason text := btrim(coalesce(p_reason, ''));
  v_id     uuid;
begin
  select e.join_date into v_join from employees e where e.id = v_me;

  if p_day > v_today then
    raise exception 'day_in_future' using errcode = 'AT422';
  end if;
  if p_day < v_today - att_fix_window_days() then
    raise exception 'too_old' using errcode = 'AT422';
  end if;
  if p_day < v_join then
    raise exception 'before_joining' using errcode = 'AT422';
  end if;
  if p_clock_out <= p_clock_in then
    raise exception 'times_invalid' using errcode = 'AT422';
  end if;
  v_in  := att_local_moment(p_day, p_clock_in);
  v_out := att_local_moment(p_day, p_clock_out);
  if v_out > now() then
    raise exception 'times_in_future' using errcode = 'AT422';
  end if;
  if v_reason = '' or char_length(v_reason) > 300 then
    raise exception 'reason_required' using errcode = 'AT422';
  end if;

  begin
    insert into attendance_fixes (employee_id, day, clock_in, clock_out, mode, reason)
    values (v_me, p_day, v_in, v_out, p_mode, v_reason)
    returning id into v_id;
  exception when unique_violation then
    raise exception 'already_pending' using errcode = 'AT422';
  end;

  return query select v_id;
end;
$$;

create or replace function att_cancel_fix(p_actor_id uuid, p_fix_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_me  uuid := app_actor_employee(p_actor_id);
  v_fix attendance_fixes%rowtype;
begin
  perform app_require_actor(p_actor_id);
  select * into v_fix from attendance_fixes f where f.id = p_fix_id for update;
  if not found or v_fix.employee_id is distinct from v_me then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  if v_fix.status <> 'pending' then
    raise exception 'already_decided' using errcode = 'AT422';
  end if;
  update attendance_fixes f set status = 'cancelled' where f.id = p_fix_id;
end;
$$;

-- Your own recent requests, newest first.
create or replace function att_list_my_fixes(p_actor_id uuid)
returns table (
  fix_id        uuid,
  day           text,
  clock_in      timestamptz,
  clock_out     timestamptz,
  mode          text,
  reason        text,
  status        text,
  decided_by    text,
  decision_note text,
  requested_at  timestamptz
)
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
  return query
  select f.id, f.day::text, f.clock_in, f.clock_out, f.mode::text, f.reason, f.status::text,
         au.name, f.decision_note, f.created_at
  from attendance_fixes f
  left join employees ap on ap.id = f.approver_id
  left join users au     on au.id = ap.user_id
  where f.employee_id = v_me and f.status <> 'cancelled'
  order by f.created_at desc
  limit 20;
end;
$$;

-- Requests waiting for this person: their reports' (a manager), or everyone's (HR). Never their own.
create or replace function att_list_fix_approvals(p_actor_id uuid)
returns table (
  fix_id         uuid,
  employee_id    uuid,
  employee_name  text,
  employee_title text,
  photo_version  int,
  day            text,
  clock_in       timestamptz,
  clock_out      timestamptz,
  mode           text,
  reason         text,
  requested_at   timestamptz,
  recorded_in    timestamptz,
  recorded_out   timestamptz
)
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
  return query
  select f.id, e.id, u.name, e.title,
         case when p.photo_upload_id is not null then p.photo_version end,
         f.day::text, f.clock_in, f.clock_out, f.mode::text, f.reason, f.created_at,
         a.clock_in, a.clock_out
  from attendance_fixes f
  join employees e on e.id = f.employee_id
  join users u     on u.id = e.user_id
  left join employee_profiles p on p.employee_id = e.id
  left join attendance_days a   on a.employee_id = e.id and a.day = f.day
  where f.status = 'pending'
    and f.employee_id is distinct from v_me
    and app_can_access_employee(p_actor_id, 'attendance.fix.approve', f.employee_id)
  order by f.day;
end;
$$;

create or replace function att_decide_fix(p_actor_id uuid, p_fix_id uuid, p_approve boolean, p_note text)
returns table (fix_id uuid, status text)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me  uuid := app_actor_employee(p_actor_id);
  v_fix attendance_fixes%rowtype;
begin
  perform app_require_actor(p_actor_id);

  select * into v_fix from attendance_fixes f where f.id = p_fix_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  if v_fix.employee_id = v_me then
    raise exception 'own_request' using errcode = 'AT422';
  end if;
  perform app_require_permission(p_actor_id, 'attendance.fix.approve', v_fix.employee_id);
  if v_fix.status <> 'pending' then
    raise exception 'already_decided' using errcode = 'AT422';
  end if;
  if not p_approve and coalesce(btrim(p_note), '') = '' then
    raise exception 'note_required' using errcode = 'AT422';
  end if;

  if p_approve then
    insert into attendance_days (employee_id, day, clock_in, clock_out, mode, source)
    values (v_fix.employee_id, v_fix.day, v_fix.clock_in, v_fix.clock_out, v_fix.mode, 'fix')
    on conflict (employee_id, day) do update
      set clock_in = excluded.clock_in, clock_out = excluded.clock_out, mode = excluded.mode,
          source = 'fix', updated_at = now();
  end if;

  update attendance_fixes f
  set status = case when p_approve then 'approved'::attendance_fix_status else 'rejected' end,
      approver_id = v_me, decided_at = now(), decision_note = nullif(btrim(p_note), '')
  where f.id = p_fix_id;

  return query select p_fix_id, case when p_approve then 'approved' else 'rejected' end;
end;
$$;
