-- Teams, for everyone: the list and one team's page. Nothing here isn't already on the org chart.

-- Every team with its lead, how many are in it, who's out today, and the first few faces.
create or replace function team_list(p_actor_id uuid, p_today date)
returns table (
  id            uuid,
  name          text,
  description   text,
  department_id uuid,
  department    text,
  lead          jsonb,
  member_count  int,
  out_today     int,
  faces         jsonb
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);

  return query
  select t.id, t.name, t.description, d.id, d.name,
         case when t.lead_id is not null then app_person_card(t.lead_id) end,
         (select count(*)::int from employees e
          where e.team_id = t.id and e.status in ('active', 'notice_period') and e.join_date <= p_today),
         (select count(*)::int from employees e
          cross join lateral org_today(e.id, e.location_id, p_today) td
          where e.team_id = t.id and e.status in ('active', 'notice_period') and e.join_date <= p_today
            and td.status = 'leave'),
         coalesce((select jsonb_agg(app_person_card(x.id) order by x.is_lead desc, x.name)
                   from (select e.id, u.name, e.id = t.lead_id as is_lead
                         from employees e join users u on u.id = e.user_id
                         where e.team_id = t.id and e.status in ('active', 'notice_period')
                           and e.join_date <= p_today
                         order by e.id = t.lead_id desc, u.name
                         limit 5) x), '[]'::jsonb)
  from teams t
  join departments d on d.id = t.department_id
  order by d.name, t.name;
end;
$$;

-- People who work here today and aren't in any team: HR's "not in a team" notice.
create or replace function team_list_unassigned(p_actor_id uuid, p_today date)
returns table (employee_id uuid, name text, title text)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_scope_all(p_actor_id, 'team.manage');

  return query
  select e.id, u.name, e.title
  from employees e join users u on u.id = e.user_id
  where e.team_id is null and e.status in ('active', 'notice_period') and e.archived_at is null
    and e.join_date <= p_today
  order by u.name;
end;
$$;

-- One team: its details (zero rows if it doesn't exist) …
create or replace function team_get(p_actor_id uuid, p_team_id uuid)
returns table (
  id            uuid,
  name          text,
  description   text,
  department_id uuid,
  department    text,
  lead_id       uuid,
  can_manage    boolean
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);

  return query
  select t.id, t.name, t.description, d.id, d.name, t.lead_id,
         app_permission_scope(p_actor_id, 'team.manage') is not distinct from 'all'
  from teams t
  join departments d on d.id = t.department_id
  where t.id = p_team_id;
end;
$$;

-- … and its people, the lead first, with today's status and their next leave (dates only).
create or replace function team_list_members(p_actor_id uuid, p_team_id uuid, p_today date)
returns table (
  employee_id   uuid,
  name          text,
  title         text,
  photo_version int,
  manager_name  text,
  location      text,
  is_lead       boolean,
  on_notice     boolean,
  today         text,
  today_label   text,
  leave_until   text,
  next_leave    jsonb
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);

  return query
  select e.id, u.name, e.title,
         case when p.photo_upload_id is not null then p.photo_version end,
         mu.name, l.name, e.id = t.lead_id, e.status = 'notice_period',
         td.status, td.label, td.until_date,
         (select jsonb_build_object('start', r.start_date, 'end', r.end_date)
          from leave_requests r
          where r.employee_id = e.id and r.status = 'approved' and r.start_date > p_today
          order by r.start_date limit 1)
  from employees e
  join teams t      on t.id = e.team_id
  join users u      on u.id = e.user_id
  join locations l  on l.id = e.location_id
  left join employees m on m.id = e.manager_id
  left join users mu    on mu.id = m.user_id
  left join employee_profiles p on p.employee_id = e.id
  cross join lateral org_today(e.id, e.location_id, p_today) td
  where e.team_id = p_team_id and e.status in ('active', 'notice_period') and e.archived_at is null
    and e.join_date <= p_today
  order by e.id = t.lead_id desc, u.name;
end;
$$;

-- HR's picker for "Add people": everyone who works here or is about to, with their team now.
create or replace function team_list_candidates(p_actor_id uuid)
returns table (employee_id uuid, name text, title text, team_id uuid, team_name text)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_scope_all(p_actor_id, 'team.manage');

  return query
  select e.id, u.name, e.title, t.id, t.name
  from employees e
  join users u on u.id = e.user_id
  left join teams t on t.id = e.team_id
  where e.status in ('preboarding', 'active', 'notice_period') and e.archived_at is null
  order by u.name;
end;
$$;

-- Departments to put a team in, for the team form.
create or replace function team_departments(p_actor_id uuid)
returns table (id uuid, name text)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_scope_all(p_actor_id, 'team.manage');
  return query select d.id, d.name from departments d order by d.name;
end;
$$;
