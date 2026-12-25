-- The helpdesk report: numbers only, no ticket content. helpdesk.report sees every team; the
-- people who answer a team see their own.

-- Which teams the viewer may see in the report.
create or replace function helpdesk_report_teams(p_actor_id uuid)
returns ticket_team[]
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(array_agg(x order by x), '{}')
  from unnest(enum_range(null::ticket_team)) x
  where app_permission_scope(p_actor_id, 'helpdesk.report') is not distinct from 'all'
     or helpdesk_is_agent(p_actor_id, x);
$$;
revoke execute on function helpdesk_report_teams(uuid) from public, app_exec;

-- One row per team the viewer may see, over the last p_days days.
--   on_time_pct: of tickets resolved in the period, replied to and fixed within their due times.
--   fix_minutes: median time to resolve, not counting time spent waiting on the person.
create or replace function helpdesk_report(p_actor_id uuid, p_days int)
returns table (
  team          ticket_team,
  people        text[],
  opened        int,
  resolved      int,
  open_now      int,
  reply_minutes int,
  fix_minutes   int,
  on_time_pct   int,
  rating        numeric,
  ratings       int
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
set jit = off
as $$
#variable_conflict use_column
declare
  v_teams ticket_team[] := helpdesk_report_teams(p_actor_id);
  v_since timestamptz := now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 366)));
begin
  perform app_require_actor(p_actor_id);
  if cardinality(v_teams) = 0 then
    raise exception 'Not allowed: helpdesk.report' using errcode = 'AT403';
  end if;
  return query
  select x.team,
         (select coalesce(array_agg(split_part(p->>'name', ' ', 1) order by p->>'name'), '{}')
          from jsonb_array_elements(helpdesk_team_people(x.team)) p),
         (select count(*)::int from tickets t where t.team = x.team and t.created_at >= v_since),
         (select count(*)::int from tickets t where t.team = x.team and t.resolved_at >= v_since),
         (select count(*)::int from tickets t where t.team = x.team and t.status in ('open', 'in_progress', 'waiting')),
         (select (percentile_cont(0.5) within group (order by extract(epoch from t.first_replied_at - t.created_at) / 60))::int
          from tickets t where t.team = x.team and t.first_replied_at is not null and t.created_at >= v_since),
         (select (percentile_cont(0.5) within group (
                    order by (extract(epoch from t.resolved_at - t.created_at) - t.paused_seconds) / 60))::int
          from tickets t where t.team = x.team and t.resolved_at >= v_since),
         (select (round(100.0 * count(*) filter (
                    where not coalesce(t.fixed_late, false)
                      and t.first_replied_at <= (helpdesk_due(t.priority, t.created_at, 0, null, now())).reply_due)
                  / nullif(count(*), 0)))::int
          from tickets t where t.team = x.team and t.resolved_at >= v_since),
         (select round(avg(t.rating), 1) from tickets t where t.team = x.team and t.rated_at >= v_since),
         (select count(*)::int from tickets t where t.team = x.team and t.rated_at >= v_since)
  from unnest(v_teams) as x(team)
  order by x.team;
end;
$$;

-- Tickets that came in each week, per team, for the last p_weeks weeks (Monday to Sunday).
create or replace function helpdesk_report_weeks(p_actor_id uuid, p_weeks int)
returns table (week_start date, team ticket_team, opened int)
language plpgsql
stable
security definer
set search_path = public, pg_temp
set jit = off
as $$
#variable_conflict use_column
declare
  v_teams ticket_team[] := helpdesk_report_teams(p_actor_id);
  v_this  date := date_trunc('week', (now() at time zone 'Asia/Kolkata'))::date;
begin
  perform app_require_actor(p_actor_id);
  if cardinality(v_teams) = 0 then
    raise exception 'Not allowed: helpdesk.report' using errcode = 'AT403';
  end if;
  return query
  select (v_this - 7 * w)::date, x.team,
         (select count(*)::int from tickets t
          where t.team = x.team
            and (t.created_at at time zone 'Asia/Kolkata')::date between v_this - 7 * w and v_this - 7 * w + 6)
  from generate_series(greatest(1, least(coalesce(p_weeks, 8), 26)) - 1, 0, -1) as w
  cross join unnest(v_teams) as x(team)
  order by 1, 2;
end;
$$;

-- What people ask about most over the last p_days days.
create or replace function helpdesk_report_categories(p_actor_id uuid, p_days int)
returns table (team ticket_team, category text, opened int)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_teams ticket_team[] := helpdesk_report_teams(p_actor_id);
begin
  perform app_require_actor(p_actor_id);
  if cardinality(v_teams) = 0 then
    raise exception 'Not allowed: helpdesk.report' using errcode = 'AT403';
  end if;
  return query
  select c.team, c.key, count(*)::int
  from tickets t join ticket_categories c on c.id = t.category_id
  where t.team = any(v_teams)
    and t.created_at >= now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 366)))
  group by c.team, c.key
  order by count(*) desc, c.team, c.key
  limit 8;
end;
$$;

-- Which teams the viewer sees in the report (empty: no report), and whether that's every team.
create or replace function helpdesk_report_access(p_actor_id uuid)
returns table (teams ticket_team[], all_teams boolean)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  perform app_require_actor(p_actor_id);
  return query
  select helpdesk_report_teams(p_actor_id),
         app_permission_scope(p_actor_id, 'helpdesk.report') is not distinct from 'all';
end;
$$;
