-- 0027: timesheets. Each person fills one sheet a week: hours per day against their projects
-- and a few internal buckets. They submit it; their manager approves it or sends it back.

create type timesheet_status as enum ('draft', 'submitted', 'approved', 'returned');

-- Hours a working day is expected to hold. Lives with the shift, in the one policy row.
alter table attendance_policy add column day_hours numeric(3, 1) not null default 8
  check (day_hours > 0 and day_hours <= 24);

-- Time that isn't on a project. HR can rename them or switch them off.
create table time_buckets (
  id     uuid primary key default gen_random_uuid(),
  code   text not null unique check (code ~ '^[A-Z]{2,4}$'),
  name   text not null check (char_length(name) between 1 and 40),
  sort   int  not null default 0,
  active boolean not null default true
);
insert into time_buckets (code, name, sort) values
  ('MTG', 'Meetings', 1),
  ('LRN', 'Learning', 2),
  ('ADM', 'Admin and other', 3);

create table timesheets (
  id           uuid primary key default gen_random_uuid(),
  employee_id  uuid not null references employees (id) on delete cascade,
  -- Always a Monday.
  week_start   date not null check (extract(isodow from week_start) = 1),
  status       timesheet_status not null default 'draft',
  submitted_at timestamptz,
  decided_at   timestamptz,
  decided_by   uuid references employees (id) on delete set null,
  -- Why it was sent back; kept until it's sent back again.
  return_note  text check (char_length(return_note) <= 500),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (employee_id, week_start)
);
create index timesheets_status_idx on timesheets (status, week_start);

-- One row per day and project (or bucket). Half hours only.
create table timesheet_entries (
  id           uuid primary key default gen_random_uuid(),
  timesheet_id uuid not null references timesheets (id) on delete cascade,
  project_id   uuid references projects (id) on delete restrict,
  bucket_id    uuid references time_buckets (id) on delete restrict,
  day          date not null,
  hours        numeric(3, 1) not null check (hours > 0 and hours <= 24 and hours * 2 = trunc(hours * 2)),
  check ((project_id is null) <> (bucket_id is null))
);
create unique index timesheet_entries_project_key on timesheet_entries (timesheet_id, project_id, day)
  where project_id is not null;
create unique index timesheet_entries_bucket_key on timesheet_entries (timesheet_id, bucket_id, day)
  where bucket_id is not null;
create index timesheet_entries_project_idx on timesheet_entries (project_id) where project_id is not null;

insert into permissions (key, description) values
  ('timesheet.approve', 'Approve or send back submitted timesheets'),
  ('timesheet.manage',  'Reopen any timesheet and change the internal buckets');

insert into role_permissions (role_id, permission_id, scope)
select r.id, p.id, x.scope::permission_scope
from (values
  ('manager', 'timesheet.approve', 'team'),
  ('hr',      'timesheet.approve', 'all'),
  ('hr',      'timesheet.manage',  'all')
) as x(role, permission, scope)
join roles r on r.key = x.role::role_key
join permissions p on p.key = x.permission;
