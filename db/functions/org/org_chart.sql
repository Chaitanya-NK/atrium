-- Today, for one person, from the company's date: a holiday at their office beats approved
-- leave beats working. Leave shows no type or reason, only that they're out and until when.
-- Internal: called from other functions.
create or replace function org_today(p_employee_id uuid, p_location_id uuid, p_today date)
returns table (status text, label text, until_date text)
language sql
stable
security definer
set search_path = public, pg_temp
set jit = off
as $$
  select case when h.name is not null then 'holiday'
              when q.end_date is not null then 'leave'
              else 'working' end,
         h.name,
         case when h.name is null then q.end_date::text end
  from (select 1) one
  left join lateral (
    select ho.name from holidays ho
    where ho.date = p_today and not ho.is_optional
      and (ho.location_id = p_location_id or ho.location_id is null)
    limit 1) h on true
  left join lateral (
    select max(lr.end_date) as end_date from leave_requests lr
    where lr.employee_id = p_employee_id and lr.status = 'approved'
      and lr.end_date >= p_today and lr.start_date <= p_today) q on true;
$$;

revoke execute on function org_today(uuid, uuid, date) from public, app_exec;

-- Everyone who works here now (joined and not left), for the org chart. Every signed-in
-- person may see it: it holds nothing the directory and profiles don't already show.
create or replace function org_list_chart(p_actor_id uuid, p_today date)
returns table (
  employee_id   uuid,
  name          text,
  title         text,
  department    text,
  location      text,
  manager_id    uuid,
  team_id       uuid,
  team_name     text,
  photo_version int,
  on_notice     boolean,
  today         text,
  today_label   text,
  leave_until   text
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

  return query
  select e.id, u.name, e.title, d.name, l.name, e.manager_id, tm.id, tm.name,
         case when p.photo_upload_id is not null then p.photo_version end,
         e.status = 'notice_period',
         t.status, t.label, t.until_date
  from employees e
  join users u        on u.id = e.user_id
  join departments d  on d.id = e.department_id
  join locations l    on l.id = e.location_id
  left join teams tm  on tm.id = e.team_id
  left join employee_profiles p on p.employee_id = e.id
  cross join lateral org_today(e.id, e.location_id, p_today) t
  where e.archived_at is null
    and e.status in ('active', 'notice_period')
    and e.join_date <= p_today
  order by u.name;
end;
$$;
