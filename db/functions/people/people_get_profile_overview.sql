-- Everything the profile's Overview cards need beyond the details:
-- org snippet, this week's Mon–Fri status, and their three most recent moments.
create or replace function people_get_profile_overview(p_actor_id uuid, p_employee_id uuid)
returns table(manager jsonb, reports jsonb, report_count integer, week jsonb, recent_moments jsonb)
language plpgsql stable security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_emp    employees;
  v_today  date;
  v_monday date;
begin
  perform app_require_actor(p_actor_id);

  select * into v_emp from employees where id = p_employee_id and archived_at is null;
  if not found then
    return;  -- zero rows → the route answers 404
  end if;

  -- "This week" is the employee's week, in their office's time zone.
  select (now() at time zone l.time_zone)::date into v_today
  from locations l where l.id = v_emp.location_id;
  v_monday := v_today - (extract(isodow from v_today)::int - 1);

  return query
  select
    -- manager (null at the top of the tree)
    (select app_person_card(m.id) from employees m
      where m.id = v_emp.manager_id and m.archived_at is null),

    -- first 5 direct reports by name, plus the full count
    coalesce((select jsonb_agg(app_person_card(x.id) order by x.name)
              from (select r.id, u.name
                    from employees r join users u on u.id = r.user_id
                    where r.manager_id = v_emp.id and r.archived_at is null
                    order by u.name
                    limit 5) x), '[]'::jsonb),
    (select count(*)::int from employees r
      where r.manager_id = v_emp.id and r.archived_at is null),

    -- Mon–Fri: holiday beats leave beats working. Leave shows no type or reason, only that they're out.
    (select jsonb_agg(jsonb_build_object(
              'date', to_char(d.day, 'YYYY-MM-DD'), 'status', d.status, 'label', d.label)
            order by d.day)
     from (
       select g.day::date as day,
              case when h.name is not null then 'holiday'
                   when q.id is not null then 'leave'
                   else 'working' end as status,
              h.name as label
       from generate_series(v_monday, v_monday + 4, interval '1 day') as g(day)
       left join lateral (
         select ho.name from holidays ho
         where ho.date = g.day::date and not ho.is_optional
           and (ho.location_id = v_emp.location_id or ho.location_id is null)
         limit 1) h on true
       left join lateral (
         select lr.id from leave_requests lr
         where lr.employee_id = v_emp.id and lr.status = 'approved'
           and g.day::date between lr.start_date and lr.end_date
         limit 1) q on true
     ) d),

    -- latest post, latest kudos received, latest kudos given (each slot may be missing)
    (select coalesce(jsonb_agg(s.card order by s.ord), '[]'::jsonb)
     from (
       select 1 as ord, app_moment_summary(x.id, 'post') as card
       from (select m.id from moments m
             where m.author_id = v_emp.id and m.kind <> 'kudos'
             order by m.created_at desc limit 1) x
       union all
       select 2, app_moment_summary(x.id, 'kudos_received')
       from (select m.id from moments m
             where m.kudos_to = v_emp.id
             order by m.created_at desc limit 1) x
       union all
       select 3, app_moment_summary(x.id, 'kudos_given')
       from (select m.id from moments m
             where m.author_id = v_emp.id and m.kind = 'kudos'
             order by m.created_at desc limit 1) x
     ) s);
end;
$$;