-- 0020: HR adds people and invites them

-- One permission for HR's employee tools: add people, send invites (later: job changes, offboarding).
insert into permissions (key, description) values
  ('employee.manage', 'Add people, send invites and manage employment');

insert into role_permissions (role_id, permission_id, scope)
select r.id, p.id, 'all'::permission_scope
from roles r, permissions p
where r.key in ('hr', 'admin') and p.key = 'employee.manage';

-- Who sent a link. The invite page and email say "Ananya Sharma from HR invited you".
alter table auth_tokens add column created_by uuid references users (id) on delete set null;
