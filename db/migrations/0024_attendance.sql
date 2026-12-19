-- 0024: attendance. People clock in (at the office or remote) and out once a day; a day they
-- couldn't record right gets a fix request that their manager approves, like leave.

create type work_mode as enum ('office', 'remote');
create type attendance_fix_status as enum ('pending', 'approved', 'rejected', 'cancelled');

-- One row: the company's shift and its time zone. The day a punch belongs to is the date in
-- this time zone, and fix times are read in it. The shift is shown to people, not enforced.
create table attendance_policy (
  id          boolean primary key default true check (id),
  time_zone   text not null default 'Asia/Kolkata',
  shift_start time not null default '09:30',
  shift_end   time not null default '18:30',
  -- ISO weekdays: 1 = Monday … 7 = Sunday.
  work_days   int[] not null default '{1,2,3,4,5}'
);
insert into attendance_policy default values;

-- One row per person per day they clocked in. clock_out null: still working, or forgot.
create table attendance_days (
  id          uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees (id),
  day         date not null,
  clock_in    timestamptz not null,
  clock_out   timestamptz,
  mode        work_mode not null,
  -- 'clock': from the buttons; 'fix': set by an approved fix request.
  source      text not null default 'clock' check (source in ('clock', 'fix')),
  updated_at  timestamptz not null default now(),
  unique (employee_id, day),
  check (clock_out is null or clock_out > clock_in)
);

create table attendance_fixes (
  id            uuid primary key default gen_random_uuid(),
  employee_id   uuid not null references employees (id),
  day           date not null,
  clock_in      timestamptz not null,
  clock_out     timestamptz not null,
  mode          work_mode not null,
  reason        text not null check (char_length(reason) between 1 and 300),
  status        attendance_fix_status not null default 'pending',
  approver_id   uuid references employees (id),
  decided_at    timestamptz,
  decision_note text,
  created_at    timestamptz not null default now(),
  check (clock_out > clock_in)
);
-- One open request per day: a second one is refused until the first is decided or cancelled.
create unique index attendance_fixes_one_pending on attendance_fixes (employee_id, day)
  where status = 'pending';
create index attendance_fixes_employee_idx on attendance_fixes (employee_id, created_at desc);

insert into permissions (key, description) values
  ('attendance.read',        'See attendance'),
  ('attendance.fix.approve', 'Approve or reject attendance fixes');

insert into role_permissions (role_id, permission_id, scope)
select r.id, p.id, x.scope::permission_scope
from (values
  ('employee', 'attendance.read',        'own'),
  ('manager',  'attendance.read',        'team'),
  ('manager',  'attendance.fix.approve', 'team'),
  ('hr',       'attendance.read',        'all'),
  ('hr',       'attendance.fix.approve', 'all'),
  ('ceo',      'attendance.read',        'all')
) as x(role, permission, scope)
join roles r       on r.key = x.role::role_key
join permissions p on p.key = x.permission;
