-- 0026: My projects, the allocation view and projects on profiles.

-- A profile's projects now come from the projects themselves, so the free-text box goes.
-- people_get_profile_details returns one column fewer: a new return type.
drop function if exists people_get_profile_details(uuid, uuid);
alter table employee_profiles
  drop constraint if exists profile_projects_length,
  drop column if exists projects_md;

-- Who sees the allocation grid: a manager for the people under them, HR and the CEO for everyone.
insert into permissions (key, description) values
  ('project.allocation.read', 'See how full each person''s week is across projects');

insert into role_permissions (role_id, permission_id, scope)
select r.id, p.id, x.scope::permission_scope
from (values
  ('manager', 'team'),
  ('hr',      'all'),
  ('ceo',     'all')
) as x(role, scope)
join roles r on r.key = x.role::role_key
join permissions p on p.key = 'project.allocation.read';
