-- Desk and room booking. Days and times are the company's (attendance_policy.time_zone).
-- A desk booking's slot: morning [0,1), afternoon [1,2), all day [0,2).

create or replace function bk_can_manage(p_actor_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select app_permission_scope(p_actor_id, 'booking.manage') is not null;
$$;
revoke execute on function bk_can_manage(uuid) from public, app_exec;

-- The company's wall-clock time now.
create or replace function bk_local_now()
returns timestamp
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select (now() at time zone p.time_zone) from attendance_policy p;
$$;
revoke execute on function bk_local_now() from public, app_exec;

-- Booking a desk: 'day', 'am' or 'pm' as a slot, and back.
create or replace function bk_slot(p_part text)
returns int4range
language sql
immutable
set search_path = public, pg_temp
as $$
  select case p_part when 'am' then int4range(0, 1) when 'pm' then int4range(1, 2)
                     when 'day' then int4range(0, 2) end;
$$;
revoke execute on function bk_slot(text) from public, app_exec;

create or replace function bk_part(p_slot int4range)
returns text
language sql
immutable
set search_path = public, pg_temp
as $$
  select case when p_slot = int4range(0, 1) then 'am' when p_slot = int4range(1, 2) then 'pm'
              else 'day' end;
$$;
revoke execute on function bk_part(int4range) from public, app_exec;

-- By when a booking must be checked in (company time): desks by 10:30 (2:30 pm for an
-- afternoon), rooms 15 minutes after they start.
create or replace function bk_deadline(p_kind booking_space_kind, p_day date, p_slot int4range)
returns timestamp
language sql
immutable
set search_path = public, pg_temp
as $$
  select case when p_kind = 'desk'
              then p_day + case when p_slot = int4range(1, 2) then time '14:30' else time '10:30' end
              else p_day + make_interval(mins => lower(p_slot) + 15) end;
$$;
revoke execute on function bk_deadline(booking_space_kind, date, int4range) from public, app_exec;

-- Why a desk or room can't be had on a day (null: it can). Doesn't look at other bookings.
create or replace function bk_unavailable(p_space_id uuid, p_day date, p_employee_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_space booking_spaces;
  v_loc   uuid;
begin
  select s.* into v_space from booking_spaces s where s.id = p_space_id;
  select f.location_id into v_loc from booking_floors f where f.id = v_space.floor_id;
  if extract(isodow from p_day) > 5 then
    return 'weekend';
  end if;
  if exists (select 1 from holidays h
             where h.date = p_day and not h.is_optional
               and (h.location_id is null or h.location_id = v_loc)) then
    return 'holiday';
  end if;
  if exists (select 1 from booking_blocks b
             where b.space_id = p_space_id and p_day between b.from_day and b.to_day) then
    return 'blocked';
  end if;
  if v_space.team_id is not null
     and not exists (select 1 from employees e where e.id = p_employee_id and e.team_id = v_space.team_id) then
    return 'team_only';
  end if;
  return null;
end;
$$;
revoke execute on function bk_unavailable(uuid, date, uuid) from public, app_exec;

-- Releases what wasn't checked in in time, and reminds people with a desk today to check in.
-- Safe to run again. Run when booking pages load and by the daily job.
create or replace function job_booking_run(p_now timestamptz)
returns table (released integer, reminded integer)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_local    timestamp := (coalesce(p_now, now()) at time zone (select p.time_zone from attendance_policy p));
  v_today    date := v_local::date;
  v_b        record;
  v_released integer := 0;
  v_reminded integer := 0;
begin
  for v_b in
    select b.id, b.employee_id, b.day, b.slot, b.kind, s.name
    from bookings b join booking_spaces s on s.id = b.space_id
    where b.status = 'booked' and b.day <= v_today
      and bk_deadline(b.kind, b.day, b.slot) <= v_local
    for update of b skip locked
  loop
    update bookings b set status = 'released', ended_at = now() where b.id = v_b.id;
    perform notify_done('booking:' || v_b.id || ':checkin');
    -- Only today's are worth telling about; older ones just tidy up.
    if v_b.day = v_today then
      perform notify_employee(v_b.employee_id, 'reminder', 'booking.released', 'Released: ',
                              v_b.name, ' wasn''t checked in in time, so someone else can have it.',
                              '/booking/mine', 'booking:' || v_b.id || ':released', false, false);
    end if;
    v_released := v_released + 1;
  end loop;

  -- From 9:30: a "Needs you" item for today's desk bookings not checked in yet.
  if v_local::time >= time '09:30' then
    for v_b in
      select b.id, b.employee_id, b.slot, s.name
      from bookings b join booking_spaces s on s.id = b.space_id
      where b.kind = 'desk' and b.status = 'booked' and b.day = v_today and b.reminded_at is null
        and b.slot <> int4range(1, 2)
      for update of b skip locked
    loop
      perform notify_employee(v_b.employee_id, 'reminder', 'booking.checkin', 'Check in at ',
                              v_b.name, ' by 10:30, or it''s released.',
                              '/booking/mine', 'booking:' || v_b.id || ':checkin', true, false);
      update bookings b set reminded_at = now() where b.id = v_b.id;
      v_reminded := v_reminded + 1;
    end loop;
  end if;
  return query select v_released, v_reminded;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Reading
-- ---------------------------------------------------------------------------------------------

-- Offices with floors to book on, the person's own office first.
create or replace function bk_offices(p_actor_id uuid)
returns table (location_id uuid, name text, mine boolean, floors jsonb)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_loc uuid := (select e.location_id from employees e where e.id = app_actor_employee(p_actor_id));
begin
  perform app_require_actor(p_actor_id);
  return query
  select l.id, l.name, l.id = v_loc,
         jsonb_agg(jsonb_build_object('id', f.id, 'name', f.name, 'width', f.width,
                                      'height', f.height) order by f.position, f.name)
  from locations l join booking_floors f on f.location_id = l.id
  group by l.id, l.name
  order by l.id = v_loc desc nulls last, l.name;
end;
$$;

-- A floor on a day: every desk and room with its place on the plan and how it stands.
-- bookings: [{part, name?, initials?, mine, near}]; names only for the person's own team or
-- department (and themselves). state: free, partly (one half taken), taken, mine, blocked,
-- holiday, team_only.
create or replace function bk_floor(p_actor_id uuid, p_floor_id uuid, p_day date)
returns table (
  id uuid, kind booking_space_kind, name text, area text, x integer, y integer, w integer,
  h integer, capacity integer, features text[], team text, state text, reason text,
  bookings jsonb, my_booking_id uuid, my_part text
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me   employees;
begin
  perform app_require_actor(p_actor_id);
  select e.* into v_me from employees e where e.id = app_actor_employee(p_actor_id);
  perform job_booking_run(null);
  return query
  with live as (
    select b.*, u.name as person, e.team_id, e.department_id
    from bookings b
    join employees e on e.id = b.employee_id
    join users u on u.id = e.user_id
    where b.day = p_day and b.status in ('booked', 'checked_in')
  )
  select s.id, s.kind, s.name, s.area, s.x, s.y, s.w, s.h, s.capacity, s.features, t.name,
         case
           when bk_unavailable(s.id, p_day, v_me.id) is not null then bk_unavailable(s.id, p_day, v_me.id)
           when exists (select 1 from live l where l.space_id = s.id and l.employee_id = v_me.id) then 'mine'
           when s.kind = 'desk' and exists (select 1 from live l where l.space_id = s.id and l.slot = int4range(0, 2))
             then 'taken'
           when s.kind = 'desk' and (select count(*) from live l where l.space_id = s.id) >= 2 then 'taken'
           when exists (select 1 from live l where l.space_id = s.id) then 'partly'
           else 'free'
         end,
         (select bl.reason from booking_blocks bl
          where bl.space_id = s.id and p_day between bl.from_day and bl.to_day limit 1),
         coalesce((select jsonb_agg(jsonb_build_object(
                     'part', bk_part(l.slot),
                     'mine', l.employee_id = v_me.id,
                     'near', l.employee_id <> v_me.id
                             and coalesce(l.team_id = v_me.team_id or l.department_id = v_me.department_id, false),
                     'name', case when l.employee_id = v_me.id
                                    or l.team_id = v_me.team_id or l.department_id = v_me.department_id
                                  then l.person end,
                     'initials', case when l.employee_id = v_me.id
                                        or l.team_id = v_me.team_id or l.department_id = v_me.department_id
                                      then upper(left(split_part(l.person, ' ', 1), 1)
                                                 || left(split_part(l.person, ' ', 2), 1)) end)
                     order by lower(l.slot))
                   from live l where l.space_id = s.id), '[]'::jsonb),
         (select l.id from live l where l.space_id = s.id and l.employee_id = v_me.id limit 1),
         (select bk_part(l.slot) from live l where l.space_id = s.id and l.employee_id = v_me.id limit 1)
  from booking_spaces s
  left join teams t on t.id = s.team_id
  where s.floor_id = p_floor_id and s.active
  order by s.kind, s.name;
end;
$$;

-- Who from the person's team or department has a desk at an office on a day.
create or replace function bk_whos_in(p_actor_id uuid, p_location_id uuid, p_day date)
returns table (employee_id uuid, name text, desk text, floor text, part text, same_team boolean)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me employees;
begin
  perform app_require_actor(p_actor_id);
  select e.* into v_me from employees e where e.id = app_actor_employee(p_actor_id);
  return query
  select e.id, u.name, s.name, f.name, bk_part(b.slot), coalesce(e.team_id = v_me.team_id, false)
  from bookings b
  join booking_spaces s on s.id = b.space_id
  join booking_floors f on f.id = s.floor_id
  join employees e on e.id = b.employee_id
  join users u on u.id = e.user_id
  where f.location_id = p_location_id and b.day = p_day and b.kind = 'desk'
    and b.status in ('booked', 'checked_in') and e.id <> v_me.id
    and coalesce(e.team_id = v_me.team_id or e.department_id = v_me.department_id, false)
  order by coalesce(e.team_id = v_me.team_id, false) desc, u.name;
end;
$$;

-- How many people have a desk at an office on a day (everyone, as a number only).
create or replace function bk_whos_in_total(p_actor_id uuid, p_location_id uuid, p_day date)
returns table (total integer)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  return query
  select count(distinct b.employee_id)::int
  from bookings b join booking_spaces s on s.id = b.space_id
  join booking_floors f on f.id = s.floor_id
  where f.location_id = p_location_id and b.day = p_day and b.kind = 'desk'
    and b.status in ('booked', 'checked_in');
end;
$$;

-- The person's bookings: from today on, and the last two weeks.
create or replace function bk_mine(p_actor_id uuid)
returns table (
  id uuid, kind booking_space_kind, space text, floor text, office text, day date, part text,
  starts_min integer, ends_min integer, title text, status booking_status,
  checked_in_at timestamptz, series_id uuid, weekdays integer[], deadline text,
  can_check_in boolean
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me    uuid := app_actor_employee(p_actor_id);
  v_local timestamp;
begin
  perform app_require_actor(p_actor_id);
  perform job_booking_run(null);
  v_local := bk_local_now();
  return query
  select b.id, b.kind, s.name, f.name, l.name, b.day,
         case when b.kind = 'desk' then bk_part(b.slot) end,
         case when b.kind = 'room' then lower(b.slot) end,
         case when b.kind = 'room' then upper(b.slot) end,
         b.title, b.status, b.checked_in_at, b.series_id, ser.weekdays,
         to_char(bk_deadline(b.kind, b.day, b.slot), 'HH24:MI'),
         b.status = 'booked' and b.day = v_local::date
           and v_local < bk_deadline(b.kind, b.day, b.slot)
           and (b.kind = 'desk' or v_local >= b.day + make_interval(mins => lower(b.slot) - 10))
  from bookings b
  join booking_spaces s on s.id = b.space_id
  join booking_floors f on f.id = s.floor_id
  join locations l on l.id = f.location_id
  left join booking_series ser on ser.id = b.series_id
  where b.employee_id = v_me and b.day >= v_local::date - 14
    and (b.day >= v_local::date or b.status <> 'cancelled')
  order by b.day >= v_local::date desc,
           case when b.day >= v_local::date then b.day end,
           case when b.day < v_local::date then b.day end desc,
           lower(b.slot);
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Booking
-- ---------------------------------------------------------------------------------------------

-- Books a desk for a day or half a day. With p_weekdays it repeats on those weekdays until
-- p_until (at most three months away): days that can't be had are skipped and listed.
-- Returns {booked: [days], skipped: [{day, why}]}.
create or replace function bk_book_desk(
  p_actor_id uuid,
  p_space_id uuid,
  p_day      date,
  p_part     text,
  p_weekdays integer[],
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
  v_today   date := bk_local_now()::date;
  v_slot    int4range := bk_slot(p_part);
  v_space   booking_spaces;
  v_series  uuid;
  v_days    date[];
  v_d       date;
  v_why     text;
  v_booked  jsonb := '[]'::jsonb;
  v_skipped jsonb := '[]'::jsonb;
begin
  perform app_require_actor(p_actor_id);
  select s.* into v_space from booking_spaces s where s.id = p_space_id and s.active;
  if v_space.id is null or v_space.kind <> 'desk' then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  if v_slot is null then
    raise exception 'invalid_part' using errcode = 'AT422';
  end if;
  if p_day is null or p_day < v_today or p_day > v_today + 14 then
    raise exception 'out_of_range' using errcode = 'AT422';
  end if;
  -- Too late for today's morning?
  if p_day = v_today and bk_local_now() >= bk_deadline('desk', p_day, v_slot) then
    raise exception 'too_late' using errcode = 'AT422';
  end if;

  if p_weekdays is null or cardinality(p_weekdays) = 0 then
    v_why := bk_unavailable(p_space_id, p_day, v_me);
    if v_why is not null then
      raise exception '%', v_why using errcode = 'AT422';
    end if;
    begin
      insert into bookings (space_id, kind, employee_id, day, slot)
      values (p_space_id, 'desk', v_me, p_day, v_slot);
    exception when exclusion_violation then
      if exists (select 1 from bookings b
                 where b.employee_id = v_me and b.day = p_day and b.kind = 'desk'
                   and b.status in ('booked', 'checked_in') and b.slot && v_slot) then
        raise exception 'already_booked' using errcode = 'AT422';
      end if;
      raise exception 'taken' using errcode = 'AT422';
    end;
    return query select jsonb_build_object('booked', jsonb_build_array(p_day), 'skipped', '[]'::jsonb);
    return;
  end if;

  if not (p_weekdays <@ array[1, 2, 3, 4, 5]) then
    raise exception 'invalid_weekdays' using errcode = 'AT422';
  end if;
  if p_until is null or p_until < p_day or p_until > v_today + 92 then
    raise exception 'invalid_until' using errcode = 'AT422';
  end if;
  insert into booking_series (employee_id, space_id, weekdays, until)
  values (v_me, p_space_id, p_weekdays, p_until)
  returning booking_series.id into v_series;
  select array_agg(g::date order by g) into v_days
  from generate_series(p_day, p_until, interval '1 day') g
  where extract(isodow from g)::int = any (p_weekdays);
  foreach v_d in array coalesce(v_days, '{}') loop
    v_why := bk_unavailable(p_space_id, v_d, v_me);
    if v_why is null then
      begin
        insert into bookings (space_id, kind, employee_id, day, slot, series_id)
        values (p_space_id, 'desk', v_me, v_d, v_slot, v_series);
        v_booked := v_booked || to_jsonb(v_d);
      exception when exclusion_violation then
        v_why := case when exists (select 1 from bookings b
                                   where b.employee_id = v_me and b.day = v_d and b.kind = 'desk'
                                     and b.status in ('booked', 'checked_in') and b.slot && v_slot)
                      then 'already_booked' else 'taken' end;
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

-- Checks in to one's own booking, on the day and in time.
create or replace function bk_check_in(p_actor_id uuid, p_booking_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_b     bookings;
  v_local timestamp := bk_local_now();
begin
  perform app_require_actor(p_actor_id);
  perform job_booking_run(null);
  select * into v_b from bookings b
  where b.id = p_booking_id and b.employee_id = app_actor_employee(p_actor_id) for update;
  if v_b.id is null then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  if v_b.status = 'checked_in' then
    return;
  end if;
  if v_b.status <> 'booked' then
    raise exception 'released' using errcode = 'AT422';
  end if;
  if v_b.day <> v_local::date
     or (v_b.kind = 'room' and v_local < v_b.day + make_interval(mins => lower(v_b.slot) - 10)) then
    raise exception 'not_yet' using errcode = 'AT422';
  end if;
  update bookings b set status = 'checked_in', checked_in_at = now() where b.id = p_booking_id;
  perform notify_done('booking:' || p_booking_id || ':checkin');
end;
$$;

-- Cancels one's own booking, or (p_series) it and the rest of its series from then on.
create or replace function bk_cancel(p_actor_id uuid, p_booking_id uuid, p_series boolean)
returns table (cancelled integer)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_b     bookings;
  v_count integer;
begin
  perform app_require_actor(p_actor_id);
  select * into v_b from bookings b
  where b.id = p_booking_id and b.employee_id = app_actor_employee(p_actor_id) for update;
  if v_b.id is null then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  if v_b.status not in ('booked', 'checked_in') or v_b.day < bk_local_now()::date then
    raise exception 'over' using errcode = 'AT422';
  end if;
  update bookings b set status = 'cancelled', ended_at = now()
  where b.status in ('booked', 'checked_in')
    and (b.id = p_booking_id
         or (p_series and v_b.series_id is not null and b.series_id = v_b.series_id and b.day >= v_b.day));
  get diagnostics v_count = row_count;
  perform notify_done(n.ref) from (
    select 'booking:' || b.id || ':checkin' as ref from bookings b
    where b.id = p_booking_id or (p_series and b.series_id = v_b.series_id)) n;
  return query select v_count;
end;
$$;
