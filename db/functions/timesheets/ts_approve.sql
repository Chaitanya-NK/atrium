-- Approving timesheets: managers for their team, HR for everyone.

-- Submitted weeks the viewer can decide, oldest first, with each row's hours by day.
create or replace function ts_list_approvals(p_actor_id uuid)
returns table (
  timesheet_id  uuid,
  employee_id   uuid,
  name          text,
  title         text,
  photo_version int,
  week_start    text,
  submitted_at  text,
  total         numeric,
  expected      numeric,
  days          jsonb,
  rows          jsonb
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
begin
  perform app_require_actor(p_actor_id);

  return query
  select t.id, e.id, u.name, e.title,
         case when pr.photo_upload_id is not null then pr.photo_version end,
         t.week_start::text,
         to_char(t.submitted_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
         coalesce((select sum(x.hours) from timesheet_entries x where x.timesheet_id = t.id), 0),
         ts_expected_hours(e.id, t.week_start),
         (select jsonb_agg(jsonb_build_object('day', w.day::text, 'kind', w.kind, 'label', w.label) order by w.day)
          from ts_week_days(e.id, t.week_start) w),
         ts_week_rows(t.id, e.id, t.week_start)
  from timesheets t
  join employees e on e.id = t.employee_id
  join users u     on u.id = e.user_id
  left join employee_profiles pr on pr.employee_id = e.id
  where t.status = 'submitted'
    and e.id is distinct from v_me
    and app_can_access_employee(p_actor_id, 'timesheet.approve', e.id)
  order by t.week_start, t.submitted_at;
end;
$$;

-- The viewer's direct reports who haven't submitted the week starting p_week_start, with
-- what they've saved so far. For the "not yet" cards.
create or replace function ts_list_missing(p_actor_id uuid, p_week_start date)
returns table (employee_id uuid, name text, title text, photo_version int, draft_hours numeric)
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
  if v_me is null or app_permission_scope(p_actor_id, 'timesheet.approve') is null then
    return;
  end if;

  return query
  select e.id, u.name, e.title,
         case when pr.photo_upload_id is not null then pr.photo_version end,
         coalesce((select sum(x.hours) from timesheets t join timesheet_entries x on x.timesheet_id = t.id
                   where t.employee_id = e.id and t.week_start = p_week_start), 0)
  from employees e
  join users u on u.id = e.user_id
  left join employee_profiles pr on pr.employee_id = e.id
  where e.manager_id = v_me and e.archived_at is null
    and e.status in ('active', 'notice_period')
    and e.join_date <= p_week_start + 6
    and not exists (select 1 from timesheets t where t.employee_id = e.id and t.week_start = p_week_start
                    and t.status in ('submitted', 'approved'))
    and ts_expected_hours(e.id, p_week_start) > 0
  order by u.name;
end;
$$;

-- Approves a submitted week, or sends it back with a note.
create or replace function ts_decide(p_actor_id uuid, p_timesheet_id uuid, p_approve boolean, p_note text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
set jit = off
as $$
declare
  v_me   uuid := app_actor_employee(p_actor_id);
  v_ts   timesheets;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  perform app_require_actor(p_actor_id);
  select * into v_ts from timesheets t where t.id = p_timesheet_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  if v_ts.employee_id = v_me then
    raise exception 'own_timesheet' using errcode = 'AT422';
  end if;
  perform app_require_permission(p_actor_id, 'timesheet.approve', v_ts.employee_id);
  if v_ts.status <> 'submitted' then
    raise exception 'not_submitted' using errcode = 'AT422';
  end if;
  if not p_approve and v_note is null then
    raise exception 'note_required' using errcode = 'AT422';
  end if;
  if char_length(coalesce(v_note, '')) > 500 then
    raise exception 'note_too_long' using errcode = 'AT422';
  end if;

  update timesheets t
  set status = case when p_approve then 'approved'::timesheet_status else 'returned'::timesheet_status end,
      decided_at = now(), decided_by = v_me,
      return_note = case when p_approve then t.return_note else v_note end,
      updated_at = now()
  where t.id = v_ts.id;
  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (p_actor_id, case when p_approve then 'timesheet.approved' else 'timesheet.returned' end,
          'timesheet', v_ts.id, jsonb_build_object('employee_id', v_ts.employee_id,
          'week_start', v_ts.week_start, 'note', v_note));
end;
$$;

-- HR reopens a submitted or approved week, with a note: it goes back to the person.
create or replace function ts_reopen(p_actor_id uuid, p_timesheet_id uuid, p_note text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
set jit = off
as $$
declare
  v_ts   timesheets;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  perform app_require_scope_all(p_actor_id, 'timesheet.manage');
  select * into v_ts from timesheets t where t.id = p_timesheet_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  if v_ts.status not in ('submitted', 'approved') then
    raise exception 'not_submitted' using errcode = 'AT422';
  end if;
  if v_note is null then
    raise exception 'note_required' using errcode = 'AT422';
  end if;
  update timesheets t
  set status = 'returned', return_note = v_note, decided_at = now(),
      decided_by = app_actor_employee(p_actor_id), updated_at = now()
  where t.id = v_ts.id;
  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (p_actor_id, 'timesheet.reopened', 'timesheet', v_ts.id,
          jsonb_build_object('employee_id', v_ts.employee_id, 'week_start', v_ts.week_start, 'note', v_note));
end;
$$;
