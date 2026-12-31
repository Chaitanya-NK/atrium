-- Setting up offices for booking (booking.manage: Facilities and admins): floors, desks and
-- rooms on a grid, who can book them, and taking them out of use for some days.

create or replace function bk_require_manager(p_actor_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  perform app_require_actor(p_actor_id);
  if not bk_can_manage(p_actor_id) then
    raise exception 'forbidden' using errcode = 'AT403';
  end if;
end;
$$;
revoke execute on function bk_require_manager(uuid) from public, app_exec;

-- Cancels live bookings from today on that a change takes away, and tells each person.
-- p_why goes after the space's name: "… is blocked: new chair on the way".
create or replace function bk_cancel_for(p_ids uuid[], p_why text)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_b     record;
  v_count integer := 0;
begin
  for v_b in
    select b.id, b.employee_id, b.day, s.name
    from bookings b join booking_spaces s on s.id = b.space_id
    where b.id = any (p_ids) and b.status in ('booked', 'checked_in')
    for update of b
  loop
    update bookings b set status = 'cancelled', ended_at = now() where b.id = v_b.id;
    perform notify_done('booking:' || v_b.id || ':checkin');
    perform notify_employee(v_b.employee_id, 'reminder', 'booking.cancelled', 'Cancelled: ',
                            v_b.name || ' on ' || to_char(v_b.day, 'Dy DD Mon'),
                            '. ' || p_why, '/booking/mine', 'booking:' || v_b.id || ':cancelled',
                            false, true);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;
revoke execute on function bk_cancel_for(uuid[], text) from public, app_exec;

-- Every office, with its floors (an office may have none yet).
create or replace function bk_setup_offices(p_actor_id uuid)
returns table (location_id uuid, name text, floors jsonb)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform bk_require_manager(p_actor_id);
  return query
  select l.id, l.name,
         coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'name', f.name, 'width', f.width,
                                                       'height', f.height)
                                    order by f.position, f.name)
                   from booking_floors f where f.location_id = l.id), '[]'::jsonb)
  from locations l
  order by l.id = (select e.location_id from employees e where e.id = app_actor_employee(p_actor_id))
           desc nulls last, l.name;
end;
$$;

-- A floor's desks and rooms as set up, with blocks from today on.
-- blocks: [{id, from, to, reason}]
create or replace function bk_setup_floor(p_actor_id uuid, p_floor_id uuid)
returns table (
  id uuid, kind booking_space_kind, name text, area text, x integer, y integer, w integer,
  h integer, capacity integer, features text[], team_id uuid, blocks jsonb, upcoming integer
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_today date := bk_local_now()::date;
begin
  perform bk_require_manager(p_actor_id);
  return query
  select s.id, s.kind, s.name, s.area, s.x, s.y, s.w, s.h, s.capacity, s.features, s.team_id,
         coalesce((select jsonb_agg(jsonb_build_object('id', bl.id, 'from', bl.from_day,
                                                       'to', bl.to_day, 'reason', bl.reason)
                                    order by bl.from_day)
                   from booking_blocks bl where bl.space_id = s.id and bl.to_day >= v_today), '[]'::jsonb),
         (select count(*)::int from bookings b
          where b.space_id = s.id and b.day >= v_today and b.status in ('booked', 'checked_in'))
  from booking_spaces s
  where s.floor_id = p_floor_id and s.active
  order by s.kind, s.name;
end;
$$;

-- Teams a desk or room can be kept for.
create or replace function bk_team_options(p_actor_id uuid)
returns table (id uuid, name text)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform bk_require_manager(p_actor_id);
  return query select t.id, t.name from teams t order by t.name;
end;
$$;

-- Adds a floor (p_id null) or renames / resizes one. Returns its id.
create or replace function bk_floor_save(
  p_actor_id    uuid,
  p_id          uuid,
  p_location_id uuid,
  p_name        text,
  p_width       integer,
  p_height      integer
)
returns table (id uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_id   uuid;
begin
  perform bk_require_manager(p_actor_id);
  if char_length(v_name) not between 1 and 60 then
    raise exception 'invalid_name' using errcode = 'AT422';
  end if;
  if p_width is null or p_height is null or p_width not between 10 and 200
     or p_height not between 10 and 200 then
    raise exception 'invalid_size' using errcode = 'AT422';
  end if;
  if p_id is not null and exists (select 1 from booking_spaces s
                                  where s.floor_id = p_id and s.active
                                    and (s.x + s.w > p_width or s.y + s.h > p_height)) then
    raise exception 'too_small' using errcode = 'AT422';
  end if;
  begin
    if p_id is null then
      if not exists (select 1 from locations l where l.id = p_location_id) then
        raise exception 'not_found' using errcode = 'AT422';
      end if;
      insert into booking_floors (location_id, name, position, width, height)
      values (p_location_id, v_name,
              coalesce((select max(f.position) + 1 from booking_floors f where f.location_id = p_location_id), 1),
              p_width, p_height)
      returning booking_floors.id into v_id;
    else
      update booking_floors f set name = v_name, width = p_width, height = p_height
      where f.id = p_id returning f.id into v_id;
      if v_id is null then
        raise exception 'not_found' using errcode = 'AT422';
      end if;
    end if;
  exception when unique_violation then
    raise exception 'name_taken' using errcode = 'AT422';
  end;
  return query select v_id;
end;
$$;

-- Removes an empty floor.
create or replace function bk_floor_delete(p_actor_id uuid, p_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform bk_require_manager(p_actor_id);
  if exists (select 1 from booking_spaces s where s.floor_id = p_id and s.active) then
    raise exception 'not_empty' using errcode = 'AT422';
  end if;
  -- Removed spaces stay, with their history, until the floor goes.
  delete from booking_floors f where f.id = p_id;
end;
$$;

-- Adds a desk or room (no id) or changes one. p: {id?, floorId, kind, name, area, x, y, w, h,
-- capacity?, features, teamId?}. Keeping it for a team cancels others' bookings from today on.
-- Returns {id, cancelled}.
create or replace function bk_space_save(p_actor_id uuid, p jsonb)
returns table (result jsonb)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_id       uuid := nullif(p ->> 'id', '')::uuid;
  v_floor    booking_floors;
  v_old      booking_spaces;
  v_kind     booking_space_kind := (p ->> 'kind')::booking_space_kind;
  v_name     text := btrim(coalesce(p ->> 'name', ''));
  v_area     text := btrim(coalesce(p ->> 'area', ''));
  v_x        integer := (p ->> 'x')::int;
  v_y        integer := (p ->> 'y')::int;
  v_w        integer := (p ->> 'w')::int;
  v_h        integer := (p ->> 'h')::int;
  v_cap      integer := nullif(p ->> 'capacity', '')::int;
  v_team     uuid := nullif(p ->> 'teamId', '')::uuid;
  v_features text[] := coalesce((select array_agg(distinct btrim(f)) from jsonb_array_elements_text(
                                   coalesce(p -> 'features', '[]'::jsonb)) f where btrim(f) <> ''), '{}');
  v_cancel   integer := 0;
begin
  perform bk_require_manager(p_actor_id);
  if v_id is not null then
    select s.* into v_old from booking_spaces s where s.id = v_id and s.active for update;
    if v_old.id is null then
      raise exception 'not_found' using errcode = 'AT422';
    end if;
    v_kind := v_old.kind;
  end if;
  select f.* into v_floor from booking_floors f where f.id = coalesce(v_old.floor_id, (p ->> 'floorId')::uuid);
  if v_floor.id is null or v_kind is null then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  if char_length(v_name) not between 1 and 40 then
    raise exception 'invalid_name' using errcode = 'AT422';
  end if;
  if char_length(v_area) > 60 or cardinality(v_features) > 12 then
    raise exception 'invalid_details' using errcode = 'AT422';
  end if;
  if v_kind = 'room' and (v_cap is null or v_cap not between 1 and 200) then
    raise exception 'invalid_capacity' using errcode = 'AT422';
  end if;
  if v_kind = 'desk' then
    v_cap := null;
  end if;
  if v_x is null or v_y is null or v_w is null or v_h is null or v_x < 0 or v_y < 0
     or v_w not between 1 and 60 or v_h not between 1 and 60
     or v_x + v_w > v_floor.width or v_y + v_h > v_floor.height then
    raise exception 'out_of_bounds' using errcode = 'AT422';
  end if;
  if exists (select 1 from booking_spaces s
             where s.floor_id = v_floor.id and s.active and s.id is distinct from v_id
               and s.x < v_x + v_w and v_x < s.x + s.w and s.y < v_y + v_h and v_y < s.y + s.h) then
    raise exception 'overlap' using errcode = 'AT422';
  end if;
  if v_team is not null and not exists (select 1 from teams t where t.id = v_team) then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  if exists (select 1 from booking_spaces s
             where s.floor_id = v_floor.id and s.active and s.id is distinct from v_id
               and lower(s.name) = lower(v_name)) then
    raise exception 'name_taken' using errcode = 'AT422';
  end if;

  if v_id is null then
    insert into booking_spaces (floor_id, kind, name, area, x, y, w, h, capacity, features, team_id)
    values (v_floor.id, v_kind, v_name, v_area, v_x, v_y, v_w, v_h, v_cap, v_features, v_team)
    returning booking_spaces.id into v_id;
  else
    update booking_spaces s
    set name = v_name, area = v_area, x = v_x, y = v_y, w = v_w, h = v_h, capacity = v_cap,
        features = v_features, team_id = v_team
    where s.id = v_id;
    if v_team is not null and v_team is distinct from v_old.team_id then
      v_cancel := bk_cancel_for(
        array(select b.id from bookings b join employees e on e.id = b.employee_id
              where b.space_id = v_id and b.day >= bk_local_now()::date
                and b.status in ('booked', 'checked_in')
                and e.team_id is distinct from v_team),
        'It''s now kept for ' || (select t.name from teams t where t.id = v_team) || '.');
    end if;
  end if;
  return query select jsonb_build_object('id', v_id, 'cancelled', v_cancel);
end;
$$;

-- Takes a desk or room off the plan. Bookings from today on are cancelled and people told.
-- Returns how many bookings were cancelled.
create or replace function bk_space_remove(p_actor_id uuid, p_id uuid)
returns table (cancelled integer)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_space  booking_spaces;
  v_cancel integer;
begin
  perform bk_require_manager(p_actor_id);
  select s.* into v_space from booking_spaces s where s.id = p_id and s.active for update;
  if v_space.id is null then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  v_cancel := bk_cancel_for(
    array(select b.id from bookings b where b.space_id = p_id and b.day >= bk_local_now()::date
          and b.status in ('booked', 'checked_in')),
    'Facilities has taken it off the floor plan.');
  if exists (select 1 from bookings b where b.space_id = p_id) then
    -- Kept for its history, under a name that frees the old one for a new desk.
    update booking_spaces s set active = false,
           name = left(s.name, 30) || ' ~' || left(s.id::text, 8)
    where s.id = p_id;
  else
    delete from booking_spaces s where s.id = p_id;
  end if;
  return query select v_cancel;
end;
$$;

-- How many live bookings a block from p_from to p_to would cancel.
create or replace function bk_block_preview(p_actor_id uuid, p_space_id uuid, p_from date, p_to date)
returns table (affected integer)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform bk_require_manager(p_actor_id);
  return query
  select count(*)::int from bookings b
  where b.space_id = p_space_id and b.day between greatest(p_from, bk_local_now()::date) and p_to
    and b.status = 'booked';
end;
$$;

-- Blocks a desk or room from p_from to p_to (up to a year ahead), cancelling bookings then that
-- aren't checked in yet. Returns how many were cancelled.
create or replace function bk_block_add(
  p_actor_id uuid,
  p_space_id uuid,
  p_from     date,
  p_to       date,
  p_reason   text
)
returns table (cancelled integer)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_today  date := bk_local_now()::date;
  v_reason text := btrim(coalesce(p_reason, ''));
  v_cancel integer;
begin
  perform bk_require_manager(p_actor_id);
  if not exists (select 1 from booking_spaces s where s.id = p_space_id and s.active) then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  if p_from is null or p_to is null or p_from < v_today or p_to < p_from or p_to > v_today + 365 then
    raise exception 'invalid_dates' using errcode = 'AT422';
  end if;
  if char_length(v_reason) > 200 then
    raise exception 'invalid_details' using errcode = 'AT422';
  end if;
  insert into booking_blocks (space_id, from_day, to_day, reason, created_by)
  values (p_space_id, p_from, p_to, v_reason, app_actor_employee(p_actor_id));
  v_cancel := bk_cancel_for(
    array(select b.id from bookings b where b.space_id = p_space_id
          and b.day between p_from and p_to and b.status = 'booked'),
    'Facilities has taken it out of use' || case when v_reason <> '' then ': ' || v_reason else '' end
      || '. Pick another one on the floor plan.');
  return query select v_cancel;
end;
$$;

create or replace function bk_block_remove(p_actor_id uuid, p_block_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform bk_require_manager(p_actor_id);
  delete from booking_blocks b where b.id = p_block_id;
  if not found then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
end;
$$;
