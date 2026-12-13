-- Shared helper: keeps updated_at current on every UPDATE.
create or replace function set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Fixed value sets, mirrored by TypeScript enums.
create type user_status as enum ('invited', 'active', 'disabled');
create type employment_status as enum ('preboarding', 'active', 'notice_period', 'exited');

create table locations (
  id           uuid primary key default gen_random_uuid(),
  name         text not null unique,
  country      text not null default 'IN',
  timezone     text not null default 'Asia/Kolkata',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table departments (
  id           uuid primary key default gen_random_uuid(),
  name         text not null unique,
  parent_id    uuid references departments (id),
  head_id      uuid,                 -- points to employees; constraint added below
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table users (
  id              uuid primary key default gen_random_uuid(),
  email           text not null unique,
  name            text not null,
  status          user_status not null default 'invited',
  password_hash   text,              -- null for Google-only accounts
  failed_logins   int not null default 0,
  locked_until    timestamptz,
  last_login_at   timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table employees (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null unique references users (id),
  emp_code       text not null unique,
  title          text not null,
  department_id  uuid not null references departments (id),
  location_id    uuid not null references locations (id),
  manager_id     uuid references employees (id),
  join_date      date not null,
  status         employment_status not null default 'active',
  archived_at    timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- Departments and employees point at each other, so this link is added last.
alter table departments
  add constraint departments_head_fk foreign key (head_id) references employees (id);

-- Indexes for the lookups we do most.
create index employees_manager_idx on employees (manager_id);
create index employees_department_idx on employees (department_id);

-- updated_at triggers.
create trigger locations_updated_at   before update on locations   for each row execute function set_updated_at();
create trigger departments_updated_at before update on departments for each row execute function set_updated_at();
create trigger users_updated_at       before update on users       for each row execute function set_updated_at();
create trigger employees_updated_at   before update on employees   for each row execute function set_updated_at();