create type leave_request_status as enum ('pending', 'approved', 'rejected', 'cancelled');

create table leave_types (
  id            uuid primary key default gen_random_uuid(),
  code          text not null unique,
  name          text not null,
  color         text not null,               -- hex, used on calendars and chips
  yearly_quota  numeric(4,1) not null,       -- days granted per year
  is_paid       boolean not null default true,
  created_at    timestamptz not null default now()
);

create table leave_balances (
  employee_id    uuid not null references employees (id) on delete cascade,
  leave_type_id  uuid not null references leave_types (id),
  year           int  not null,
  accrued        numeric(4,1) not null default 0,
  used           numeric(4,1) not null default 0 check (used >= 0),
  primary key (employee_id, leave_type_id, year)
);

create table leave_requests (
  id             uuid primary key default gen_random_uuid(),
  employee_id    uuid not null references employees (id) on delete cascade,
  leave_type_id  uuid not null references leave_types (id),
  start_date     date not null,
  end_date       date not null,
  days           numeric(4,1) not null check (days > 0),
  reason         text not null,
  status         leave_request_status not null default 'pending',
  approver_id    uuid references employees (id),
  decided_at     timestamptz,
  decision_note  text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check (end_date >= start_date)
);
create index leave_requests_employee_idx on leave_requests (employee_id, start_date);
create index leave_requests_pending_idx on leave_requests (approver_id) where status = 'pending';
create trigger leave_requests_updated_at before update on leave_requests
  for each row execute function set_updated_at();

create table holidays (
  id           uuid primary key default gen_random_uuid(),
  location_id  uuid references locations (id),   -- null = every location
  date         date not null,
  name         text not null,
  is_optional  boolean not null default false,
  unique (location_id, date)
);

-- Reference data: the leave types every company starts with.
insert into leave_types (code, name, color, yearly_quota, is_paid) values
  ('casual',   'Casual leave', '#9aa6ff', 12, true),
  ('sick',     'Sick leave',   '#ff8a8a', 8,  true),
  ('earned',   'Earned leave', '#6ee7a0', 15, true),
  ('comp_off', 'Comp off',     '#fbbf5a', 0,  true),
  ('unpaid',   'Unpaid leave', '#a1a1aa', 0,  false);