-- 0050: company events. HR, the CEO and admins (announcement.manage) invite everyone or chosen
-- departments, offices and teams; people answer Going, Maybe or Can't go. With a place limit,
-- Going beyond it waits in line, first come first served. Photos live in Moments, linked here.

create type event_mode as enum ('in_person', 'online', 'both');
create type event_answer as enum ('going', 'maybe', 'no');

create table events (
  id              uuid primary key default gen_random_uuid(),
  title           text not null check (char_length(title) between 1 and 120),
  about           text not null default '' check (char_length(about) <= 3000),
  starts_at       timestamptz not null,
  ends_at         timestamptz not null,
  reply_by        date,
  mode            event_mode not null,
  location_id     uuid references locations (id),
  venue           text check (char_length(venue) <= 200),
  meeting_url     text check (meeting_url ~ '^https://' and char_length(meeting_url) <= 500),
  capacity        integer check (capacity between 1 and 10000),
  audience_all    boolean not null default true,
  email_all       boolean not null default false,
  created_by      uuid not null references employees (id),
  cancelled_at    timestamptz,
  -- When the invites went out.
  sent_at         timestamptz,
  photos_moment_id uuid references moments (id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  check (ends_at > starts_at),
  check (mode = 'online' or location_id is not null),
  check (mode = 'in_person' or meeting_url is not null)
);
create index events_starts_idx on events (starts_at);

create table event_audience (
  event_id uuid not null references events (id) on delete cascade,
  kind     text not null check (kind in ('department', 'location', 'team')),
  ref_id   uuid not null,
  primary key (event_id, kind, ref_id)
);

create table event_rsvps (
  event_id    uuid not null references events (id) on delete cascade,
  employee_id uuid not null references employees (id) on delete cascade,
  answer      event_answer not null,
  -- Allergies, "joining late"…
  note        text check (char_length(note) <= 300),
  -- When they said Going: their place in line when it's full.
  going_since timestamptz,
  answered_at timestamptz not null default clock_timestamp(),
  primary key (event_id, employee_id)
);
create index event_rsvps_going_idx on event_rsvps (event_id, going_since) where answer = 'going';
