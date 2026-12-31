-- Meeting rooms: a room's slot is minutes from midnight (company time), in 15-minute steps
-- between 8:00 and 20:00. Booked by the hour or so, alone or every week on that weekday.

-- Every room at an office on a day, with its bookings. Titles and names only for the person's
-- own team or department (and themselves); for others, just that it's taken.
-- bookings: [{id, from, to, title?, name?, mine, checkedIn}]
create or replace function bk_rooms(p_actor_id uuid, p_location_id uuid, p_day date)
returns table (
  id uuid, name text, floor text, area text, capacity integer, features text[], team text,
  reason text, bookings jsonb
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me employees;
begin
  perform app_require_actor(p_actor_id);
  select e.* into v_me from employees e where e.id = app_actor_employee(p_actor_id);
  perform job_booking_run(null);
  return query
  select s.id, s.name, f.name, s.area, s.capacity, s.features, t.name,
         bk_unavailable(s.id, p_day, v_me.id),
         coalesce((select jsonb_agg(jsonb_build_object(
                     'id', case when b.employee_id = v_me.id then b.id end,
                     'from', lower(b.slot), 'to', upper(b.slot),
                     'mine', b.employee_id = v_me.id,
                     'checkedIn', b.status = 'checked_in',
                     'title', case when b.employee_id = v_me.id
                                     or coalesce(e.team_id = v_me.team_id
                                                 or e.department_id = v_me.department_id, false)
                                   then b.title end,
                     'name', case when b.employee_id = v_me.id
                                    or coalesce(e.team_id = v_me.team_id
                                                or e.department_id = v_me.department_id, false)
                                  then u.name end)
                     order by lower(b.slot))
                   from bookings b
                   join employees e on e.id = b.employee_id
                   join users u on u.id = e.user_id
                   where b.space_id = s.id and b.day = p_day
                     and b.status in ('booked', 'checked_in')), '[]'::jsonb)
  from booking_spaces s
  join booking_floors f on f.id = s.floor_id
  left join teams t on t.id = s.team_id
  where f.location_id = p_location_id and s.kind = 'room' and s.active
  order by f.position, s.capacity desc nulls last, s.name;
end;
$$;

-- Books a room from p_from to p_to (minutes from midnight) with a title. With p_until it
-- repeats every week on that weekday until then (at most three months away): weeks that can't
-- be had are skipped and listed. Returns {booked: [days], skipped: [{day, why}]}.
create or replace function bk_book_room(
  p_actor_id uuid,
  p_space_id uuid,
  p_day      date,
  p_from     integer,
  p_to       integer,
  p_title    text,
  p_until    date
)
returns table (result jsonb)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me      uuid := app_actor_employee(p_actor_id);
  v_local   timestamp := bk_local_now();
  v_today   date := v_local::date;
  v_slot    int4range;
  v_title   text := btrim(coalesce(p_title, ''));
  v_space   booking_spaces;
  v_series  uuid;
  v_d       date;
  v_why     text;
  v_booked  jsonb := '[]'::jsonb;
  v_skipped jsonb := '[]'::jsonb;
begin
  perform app_require_actor(p_actor_id);
  select s.* into v_space from booking_spaces s where s.id = p_space_id and s.active;
  if v_space.id is null or v_space.kind <> 'room' then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  if p_from is null or p_to is null or p_from % 15 <> 0 or p_to % 15 <> 0
     or p_from < 480 or p_to > 1200 or p_to <= p_from then
    raise exception 'invalid_time' using errcode = 'AT422';
  end if;
  if char_length(v_title) = 0 or char_length(v_title) > 120 then
    raise exception 'invalid_title' using errcode = 'AT422';
  end if;
  if p_day is null or p_day < v_today or p_day > v_today + 14 then
    raise exception 'out_of_range' using errcode = 'AT422';
  end if;
  if p_day = v_today and v_local >= p_day + make_interval(mins => p_to) then
    raise exception 'too_late' using errcode = 'AT422';
  end if;
  v_slot := int4range(p_from, p_to);

  if p_until is null then
    v_why := bk_unavailable(p_space_id, p_day, v_me);
    if v_why is not null then
      raise exception '%', v_why using errcode = 'AT422';
    end if;
    begin
      insert into bookings (space_id, kind, employee_id, day, slot, title)
      values (p_space_id, 'room', v_me, p_day, v_slot, v_title);
    exception when exclusion_violation then
      raise exception 'taken' using errcode = 'AT422';
    end;
    return query select jsonb_build_object('booked', jsonb_build_array(p_day), 'skipped', '[]'::jsonb);
    return;
  end if;

  if p_until < p_day or p_until > v_today + 92 then
    raise exception 'invalid_until' using errcode = 'AT422';
  end if;
  insert into booking_series (employee_id, space_id, weekdays, until)
  values (v_me, p_space_id, array[extract(isodow from p_day)::int], p_until)
  returning booking_series.id into v_series;
  for v_d in select g::date from generate_series(p_day, p_until, interval '7 days') g loop
    v_why := bk_unavailable(p_space_id, v_d, v_me);
    if v_why is null then
      begin
        insert into bookings (space_id, kind, employee_id, day, slot, title, series_id)
        values (p_space_id, 'room', v_me, v_d, v_slot, v_title, v_series);
        v_booked := v_booked || to_jsonb(v_d);
      exception when exclusion_violation then
        v_why := 'taken';
      end;
    end if;
    if v_why is not null then
      v_skipped := v_skipped || jsonb_build_object('day', v_d, 'why', v_why);
    end if;
  end loop;
  if jsonb_array_length(v_booked) = 0 then
    raise exception 'nothing_free' using errcode = 'AT422';
  end if;
  return query select jsonb_build_object('booked', v_booked, 'skipped', v_skipped);
end;
$$;
