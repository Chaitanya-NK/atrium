-- Who did what, when. Starts with role changes; other features will write here later.
create table audit_log (
  id         bigint generated always as identity primary key,
  actor_id   uuid references users(id) on delete set null,
  action     text not null,
  entity     text not null,
  entity_id  uuid,
  details    jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_entity_idx on audit_log (entity, entity_id, created_at desc);
create index audit_log_recent_idx on audit_log (action, created_at desc);

insert into permissions (key, description) values
  ('access.role.read',   'See who has which role'),
  ('access.role.assign', 'Give or remove roles');

insert into role_permissions (role_id, permission_id, scope)
select r.id, p.id, x.scope::permission_scope
from (values
  ('admin', 'access.role.read',   'all'),
  ('admin', 'access.role.assign', 'all'),
  ('hr',    'access.role.read',   'all')
) as x(role, permission, scope)
join roles r       on r.key = x.role::role_key
join permissions p on p.key = x.permission;