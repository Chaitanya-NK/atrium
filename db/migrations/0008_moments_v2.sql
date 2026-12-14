-- Birthdays. Only the day and month are ever shown; no function returns the year.
alter table employees add column birth_date date;

create type moment_kind as enum ('post', 'kudos', 'announcement');

create table company_values (
  key  text primary key,
  name text not null,
  sort smallint not null
);
insert into company_values (key, name, sort) values
  ('ownership',      'Ownership',      1),
  ('teamwork',       'Teamwork',       2),
  ('customer_first', 'Customer first', 3),
  ('craft',          'Craft',          4),
  ('kindness',       'Kindness',       5);

alter table moments
  add column kind        moment_kind not null default 'post',
  add column kudos_to    uuid references employees(id) on delete cascade,
  add column kudos_value text references company_values(key),
  -- Kudos must have both a recipient and a value; other kinds must have neither.
  add constraint moments_kudos_check
    check ((kind = 'kudos') = (kudos_to is not null and kudos_value is not null));

create table moment_tags (
  moment_id   uuid not null references moments(id) on delete cascade,
  employee_id uuid not null references employees(id) on delete cascade,
  primary key (moment_id, employee_id)
);

create table moment_topics (
  moment_id uuid not null references moments(id) on delete cascade,
  topic     text not null check (topic ~ '^[a-z0-9_]{1,40}$'),
  primary key (moment_id, topic)
);
create index moment_topics_topic_idx on moment_topics (topic);

-- Only HR and the CEO can post announcements.
insert into permissions (key, description) values
  ('moment.announcement.create', 'Post announcements on Moments');

insert into role_permissions (role_id, permission_id, scope)
select r.id, p.id, x.scope::permission_scope
from (values
  ('hr',  'moment.announcement.create', 'all'),
  ('ceo', 'moment.announcement.create', 'all')
) as x(role, permission, scope)
join roles r       on r.key = x.role::role_key
join permissions p on p.key = x.permission;