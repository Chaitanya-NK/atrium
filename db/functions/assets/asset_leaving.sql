-- People leaving, and what IT has to collect from them.

-- One person's checklist: what they still have, and what came back (or didn't) since p_since.
-- Internal: the callers check who may see it.
create or replace function asset_leaver_items(p_employee_id uuid, p_since date)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(jsonb_agg(x.item order by x.open desc, x.tag), '[]'::jsonb)
  from (
    select true as open, a.tag, jsonb_build_object(
             'asset_id', a.id, 'tag', a.tag, 'kind', a.kind, 'name', a.name, 'serial', a.serial,
             'state', 'with_them', 'status', a.status, 'on', a.assigned_on,
             'note', a.handed_with, 'condition', null, 'by', null) as item
    from assets a
    where a.holder_id = p_employee_id
    union all
    select false, a.tag, jsonb_build_object(
             'asset_id', a.id, 'tag', a.tag, 'kind', a.kind, 'name', a.name, 'serial', a.serial,
             'state', case when ev.kind = 'lost' then 'not_returned' else 'collected' end,
             'status', a.status, 'on', ev.happened_on, 'note', ev.note, 'condition', ev.condition,
             'by', u.name)
    from (
      select distinct on (ev.asset_id) ev.*
      from asset_events ev
      where ev.employee_id = p_employee_id and ev.kind in ('returned', 'lost')
        and ev.happened_on >= p_since
      order by ev.asset_id, ev.happened_on desc, ev.created_at desc
    ) ev
    join assets a on a.id = ev.asset_id
    left join employees ae on ae.id = ev.actor_id
    left join users u on u.id = ae.user_id
    where a.holder_id is distinct from p_employee_id
  ) x;
$$;
revoke execute on function asset_leaver_items(uuid, date) from public, app_exec;

-- Everyone on notice, and anyone who has left with something still out. Items count back 90
-- days from the last day, so what IT collected during the notice shows as done.
create or replace function asset_leavers(p_actor_id uuid)
returns table (
  employee_id      uuid,
  name             text,
  title            text,
  photo_version    int,
  department       text,
  location         text,
  last_working_day date,
  exit_reason      exit_reason,
  exited           boolean,
  items            jsonb
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
set jit = off
as $$
#variable_conflict use_column
begin
  perform app_require_scope_all(p_actor_id, 'asset.read');
  return query
  select e.id, u.name, e.title,
         case when pr.photo_upload_id is not null then pr.photo_version end,
         d.name, l.name, e.last_working_day, e.exit_reason, e.status = 'exited',
         asset_leaver_items(e.id, coalesce(e.last_working_day, current_date) - 90)
  from employees e
  join users u on u.id = e.user_id
  left join departments d on d.id = e.department_id
  left join locations l on l.id = e.location_id
  left join employee_profiles pr on pr.employee_id = e.id
  where e.status = 'notice_period'
     or (e.status = 'exited' and exists (select 1 from assets a where a.holder_id = e.id))
  order by e.last_working_day nulls last, u.name;
end;
$$;

-- The handover form for one person (zero rows if they don't exist).
create or replace function asset_handover(p_actor_id uuid, p_employee_id uuid)
returns table (
  employee_id      uuid,
  name             text,
  emp_code         text,
  title            text,
  department       text,
  location         text,
  last_working_day date,
  items            jsonb
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_scope_all(p_actor_id, 'asset.read');
  return query
  select e.id, u.name, e.emp_code, e.title, d.name, l.name, e.last_working_day,
         asset_leaver_items(e.id, coalesce(e.last_working_day, current_date) - 90)
  from employees e
  join users u on u.id = e.user_id
  left join departments d on d.id = e.department_id
  left join locations l on l.id = e.location_id
  where e.id = p_employee_id;
end;
$$;

-- What one person has now, for HR's page about them. Empty if the viewer can't see their assets.
create or replace function asset_person_list(p_actor_id uuid, p_employee_id uuid)
returns table (
  id          uuid,
  tag         text,
  kind        asset_kind,
  name        text,
  status      asset_status,
  assigned_on date
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  if not app_can_access_employee(p_actor_id, 'asset.read', p_employee_id) then
    return;
  end if;
  return query
  select a.id, a.tag, a.kind, a.name, a.status, a.assigned_on
  from assets a
  where a.holder_id = p_employee_id
  order by array_position(array['laptop', 'phone', 'accessory', 'access_card', 'key']::asset_kind[], a.kind),
           a.tag;
end;
$$;
