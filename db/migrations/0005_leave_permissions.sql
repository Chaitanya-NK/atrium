insert into permissions (key, description) values
  ('leave.balance.read',    'See leave balances'),
  ('leave.request.read',    'See leave requests'),
  ('leave.request.create',  'Apply for leave'),
  ('leave.request.approve', 'Approve or reject leave'),
  ('leave.policy.manage',   'Manage leave types and holidays');

insert into role_permissions (role_id, permission_id, scope)
select r.id, p.id, x.scope::permission_scope
from (values
  ('employee', 'leave.balance.read',    'own'),
  ('employee', 'leave.request.read',    'own'),
  ('employee', 'leave.request.create',  'own'),
  ('manager',  'leave.balance.read',    'team'),
  ('manager',  'leave.request.read',    'team'),
  ('manager',  'leave.request.approve', 'team'),
  ('hr',       'leave.balance.read',    'all'),
  ('hr',       'leave.request.read',    'all'),
  ('hr',       'leave.request.approve', 'all'),
  ('hr',       'leave.policy.manage',   'all'),
  ('ceo',      'leave.balance.read',    'all'),
  ('ceo',      'leave.request.read',    'all'),
  ('admin',    'leave.policy.manage',   'all')
) as x(role, permission, scope)
join roles r       on r.key = x.role::role_key
join permissions p on p.key = x.permission;