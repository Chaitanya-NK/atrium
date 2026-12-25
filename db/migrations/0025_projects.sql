-- 0025: projects. A project has a lead, a team with a share of each person's week, and
-- milestones. No tasks: Atrium tracks who is on what, not the work itself.

create type project_status   as enum ('planning', 'active', 'on_hold', 'completed');
create type project_health   as enum ('on_track', 'at_risk', 'blocked');
create type milestone_status as enum ('upcoming', 'in_progress', 'done');

create table projects (
  id          uuid primary key default gen_random_uuid(),
  -- Short and upper case, like NVA: shows on cards and in the allocation grid.
  code        text not null check (code ~ '^[A-Z][A-Z0-9]{1,5}$'),
  name        text not null check (char_length(name) between 1 and 80),
  description text check (char_length(description) <= 300),
  -- Null: an internal project.
  client      text check (char_length(client) between 1 and 80),
  billable    boolean not null default false,
  status      project_status not null default 'planning',
  -- Set by hand by the lead; nothing works it out.
  health      project_health not null default 'on_track',
  -- Always one of the project's current members; the functions keep it that way.
  lead_id     uuid references employees (id) on delete set null,
  start_date  date not null,
  -- Null: no end date yet.
  end_date    date,
  created_by  uuid references employees (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (not billable or client is not null),
  check (end_date is null or end_date >= start_date)
);
create unique index projects_code_key on projects (code);
create unique index projects_name_key on projects (lower(name));

-- Who is on a project and how much of their week it takes. Leaving keeps the row with a
-- left_on date, so the project stays in their history.
create table project_members (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references projects (id) on delete cascade,
  employee_id uuid not null references employees (id) on delete cascade,
  role        text not null check (char_length(role) between 1 and 40),
  allocation  int  not null check (allocation between 5 and 100 and allocation % 5 = 0),
  joined_on   date not null,
  left_on     date,
  check (left_on is null or left_on >= joined_on)
);
create unique index project_members_current_key on project_members (project_id, employee_id)
  where left_on is null;
create index project_members_employee_idx on project_members (employee_id) where left_on is null;

create table project_milestones (
  id         uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 80),
  due_date   date not null,
  status     milestone_status not null default 'upcoming',
  done_on    date,
  created_at timestamptz not null default now(),
  check ((status = 'done') = (done_on is not null))
);
create index project_milestones_project_idx on project_milestones (project_id, due_date);

insert into permissions (key, description) values
  ('project.create', 'Start new projects'),
  ('project.manage', 'Change any project, its team and milestones');

insert into role_permissions (role_id, permission_id, scope)
select r.id, p.id, 'all'::permission_scope
from (values
  ('manager', 'project.create'),
  ('hr',      'project.create'),
  ('hr',      'project.manage'),
  ('admin',   'project.create'),
  ('admin',   'project.manage')
) as x(role, permission)
join roles r on r.key = x.role::role_key
join permissions p on p.key = x.permission;
