-- "My team": the people under the viewer, with today's status, leave left and their next leave.
-- p_everyone false: direct reports only; true: everyone below the viewer, at any depth.
-- Leave left comes only where the viewer may read that person's balances (a manager: their
-- direct reports; HR and the CEO: anyone); for the rest it is null and the page shows a dash.
-- Like the org chart, only people who work here now: not before their first day, not after their last.
create or replace function org_my_team(p_actor_id uuid, p_today date, p_everyone boolean)
returns table (
  employee_id   uuid,
  name          text,
  title         text,
  photo_version int,
  manager_id    uuid,
  manager_name  text,
  team_id       uuid,
  team_name     text,
  depth         int,
  on_notice     boolean,
  today         text,
  today_label   text,
  leave_until   text,
  balances      jsonb,
  next_leave    jsonb
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
set jit = off
as $$
#variable_conflict use_column
declare
  v_me   uuid := app_actor_employee(p_actor_id);
  v_year int  := extract(year from p_today)::int;
begin
  perform app_require_actor(p_actor_id);
  if v_me is null then
    return;
  end if;

  return query
  with recursive below as (
    select e.id, 1 as depth, array[v_me, e.id] as seen
    from employees e
    where e.manager_id = v_me and e.archived_at is null
    union all
    select e.id, b.depth + 1, b.seen || e.id
    from employees e
    join below b on e.manager_id = b.id
    where p_everyone and e.archived_at is null and not e.id = any(b.seen)
  )
  select e.id, u.name, e.title,
         case when p.photo_upload_id is not null then p.photo_version end,
         e.manager_id, mu.name, tm.id, tm.name, b.depth,
         e.status = 'notice_period',
         t.status, t.label, t.until_date,
         case when app_can_access_employee(p_actor_id, 'leave.balance.read', e.id) then
           coalesce((
             select jsonb_agg(jsonb_build_object(
                      'code', lt.code, 'name', lt.name, 'color', lt.color,
                      'available', bal.accrued - bal.used - coalesce((
                        select sum(r.days) from leave_requests r
                        where r.employee_id = e.id and r.leave_type_id = lt.id
                          and r.status = 'pending'
                          and extract(year from r.start_date) = v_year), 0))
                    order by lt.yearly_quota desc, lt.name)
             from leave_balances bal
             join leave_types lt on lt.id = bal.leave_type_id
             where bal.employee_id = e.id and bal.year = v_year and bal.accrued > 0
           ), '[]'::jsonb)
         end,
         (select jsonb_build_object(
                   'start', r.start_date, 'end', r.end_date, 'type_name', lt.name,
                   'color', lt.color, 'status', r.status)
          from leave_requests r
          join leave_types lt on lt.id = r.leave_type_id
          where r.employee_id = e.id and r.status in ('pending', 'approved')
            and r.start_date > p_today
          order by r.start_date
          limit 1)
  from below b
  join employees e on e.id = b.id
  join users u     on u.id = e.user_id
  left join employees m on m.id = e.manager_id
  left join users mu    on mu.id = m.user_id
  left join teams tm    on tm.id = e.team_id
  left join employee_profiles p on p.employee_id = e.id
  cross join lateral org_today(e.id, e.location_id, p_today) t
  where e.status in ('active', 'notice_period') and e.join_date <= p_today
  order by b.depth, u.name;
end;
$$;
