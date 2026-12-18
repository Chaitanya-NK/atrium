-- 0023: teams. A team is who you work with, inside a department; a manager is who approves your
-- leave. They're separate: anyone can be in a team whatever their manager or department.

create table teams (
  id            uuid primary key default gen_random_uuid(),
  name          text not null check (char_length(name) between 1 and 60),
  department_id uuid not null references departments (id),
  -- Always one of the team's own members; the functions keep it that way.
  lead_id       uuid references employees (id) on delete set null,
  description   text check (char_length(description) <= 200),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create unique index teams_name_key on teams (lower(name));

-- At most one team each. Deleting a team leaves its people without one.
alter table employees add column team_id uuid references teams (id) on delete set null;
create index employees_team_idx on employees (team_id);

insert into permissions (key, description) values
  ('team.manage', 'Create teams and move people between them');

insert into role_permissions (role_id, permission_id, scope)
select r.id, p.id, 'all'::permission_scope
from roles r, permissions p
where r.key in ('hr', 'admin') and p.key = 'team.manage';

-- The org chart and My team now say which team each person is in: new return types.
drop function if exists org_list_chart(uuid, date);
drop function if exists org_my_team(uuid, date, boolean);
