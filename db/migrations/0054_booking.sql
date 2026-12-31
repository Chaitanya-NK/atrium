-- 0054: desk and room booking. Offices are the existing locations; Facilities and admins
-- (booking.manage) lay out floors with desks and rooms on a grid. People book desks for a day
-- or half a day, up to two weeks ahead (or as a weekly series), and check in on the day, or the
-- desk is released for someone else.
--
-- A booking's slot is a range on its day: for desks the halves of the day (morning [0,1),
-- afternoon [1,2), all day [0,2)); for rooms, minutes from midnight. Exclusion constraints stop
-- two live bookings of one desk or room from overlapping, and one person holding two desks at
-- the same time.

create extension if not exists btree_gist;

create type booking_space_kind as enum ('desk', 'room');
create type booking_status as enum ('booked', 'checked_in', 'released', 'cancelled');

create table booking_floors (
  id          uuid primary key default gen_random_uuid(),
  location_id uuid not null references locations (id),
  name        text not null check (char_length(name) between 1 and 60),
  position    integer not null default 1,
  -- The plan's size in grid cells.
  width       integer not null default 40 check (width between 10 and 200),
  height      integer not null default 28 check (height between 10 and 200),
  unique (location_id, name)
);

create table booking_spaces (
  id        uuid primary key default gen_random_uuid(),
  floor_id  uuid not null references booking_floors (id) on delete cascade,
  kind      booking_space_kind not null,
  name      text not null check (char_length(name) between 1 and 40),
  area      text not null default '' check (char_length(area) <= 60),
  -- Where it sits on the plan, in grid cells.
  x         integer not null check (x >= 0),
  y         integer not null check (y >= 0),
  w         integer not null default 3 check (w between 1 and 60),
  h         integer not null default 3 check (h between 1 and 60),
  capacity  integer check (capacity between 1 and 200),
  features  text[] not null default '{}',
  -- Kept for one team: only its members can book it.
  team_id   uuid references teams (id) on delete set null,
  active    boolean not null default true,
  unique (floor_id, name),
  check (kind = 'room' or capacity is null)
);

-- Facilities takes a desk or room out of use for some days.
create table booking_blocks (
  id         uuid primary key default gen_random_uuid(),
  space_id   uuid not null references booking_spaces (id) on delete cascade,
  from_day   date not null,
  to_day     date not null check (to_day >= from_day),
  reason     text not null default '' check (char_length(reason) <= 200),
  created_by uuid not null references employees (id),
  created_at timestamptz not null default now()
);
create index booking_blocks_space_idx on booking_blocks (space_id, from_day);

-- A repeating booking: these weekdays (1 Monday … 5 Friday) until a day.
create table booking_series (
  id          uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees (id) on delete cascade,
  space_id    uuid not null references booking_spaces (id) on delete cascade,
  weekdays    integer[] not null check (weekdays <@ array[1, 2, 3, 4, 5] and cardinality(weekdays) > 0),
  until       date not null,
  created_at  timestamptz not null default now()
);

create table bookings (
  id            uuid primary key default gen_random_uuid(),
  space_id      uuid not null references booking_spaces (id) on delete cascade,
  kind          booking_space_kind not null,
  employee_id   uuid not null references employees (id) on delete cascade,
  day           date not null,
  slot          int4range not null,
  title         text check (char_length(title) <= 120),
  series_id     uuid references booking_series (id) on delete set null,
  status        booking_status not null default 'booked',
  checked_in_at timestamptz,
  -- Told to check in (desks, on the morning).
  reminded_at   timestamptz,
  ended_at      timestamptz,
  created_at    timestamptz not null default now(),
  exclude using gist (space_id with =, day with =, slot with &&)
    where (status in ('booked', 'checked_in')),
  exclude using gist (employee_id with =, day with =, slot with &&)
    where (kind = 'desk' and status in ('booked', 'checked_in'))
);
create index bookings_day_idx on bookings (day, status);
create index bookings_employee_idx on bookings (employee_id, day);

insert into permissions (key, description) values
  ('booking.manage', 'Set up offices, floors, desks and rooms for booking');
insert into role_permissions (role_id, permission_id, scope)
select r.id, p.id, 'all'
from roles r cross join permissions p
where r.key in ('facilities', 'admin') and p.key = 'booking.manage';
