-- 0032: helpdesk. Anyone can raise a ticket with IT, HR, Finance or Facilities; that team's
-- people pick it up, reply, keep internal notes and resolve it. Only the person who raised a
-- ticket and the team answering it can see it.

insert into roles (key, name) values ('facilities', 'Facilities') on conflict (key) do nothing;

create type ticket_team     as enum ('it', 'hr', 'finance', 'facilities');
create type ticket_status   as enum ('open', 'in_progress', 'waiting', 'resolved', 'closed');
create type ticket_priority as enum ('low', 'normal', 'high', 'urgent');
create type ticket_message_kind as enum ('reply', 'note');

-- What each team is asked about. key is stable (the app translates it); name is for emails.
create table ticket_categories (
  id    uuid primary key default gen_random_uuid(),
  team  ticket_team not null,
  key   text not null check (key ~ '^[a-z_]{2,40}$'),
  name  text not null,
  sort  int not null default 0,
  unique (team, key)
);

insert into ticket_categories (team, key, name, sort) values
  ('it', 'access', 'Access & accounts', 1), ('it', 'software', 'Software', 2),
  ('it', 'hardware', 'Hardware', 3), ('it', 'network', 'Network & Wi-Fi', 4),
  ('it', 'email', 'Email & calendar', 5), ('it', 'other', 'Something else', 9),
  ('hr', 'policies', 'Policies', 1), ('hr', 'letters', 'Letters & documents', 2),
  ('hr', 'leave', 'Leave & attendance', 3), ('hr', 'benefits', 'Benefits & insurance', 4),
  ('hr', 'other', 'Something else', 9),
  ('finance', 'reimbursements', 'Reimbursements', 1), ('finance', 'payslips', 'Salary & payslips', 2),
  ('finance', 'tax', 'Tax & investments', 3), ('finance', 'other', 'Something else', 9),
  ('facilities', 'desk', 'Desk & seating', 1), ('facilities', 'electrical', 'AC & electrical', 2),
  ('facilities', 'cleaning', 'Cleaning', 3), ('facilities', 'pantry', 'Pantry', 4),
  ('facilities', 'parking', 'Parking & access', 5), ('facilities', 'other', 'Something else', 9);

-- The last number each team handed out: IT-218 is IT's 218th ticket.
create table ticket_counters (
  team ticket_team primary key,
  last int not null default 0
);
insert into ticket_counters (team) select unnest(enum_range(null::ticket_team));

create table tickets (
  id               uuid primary key default gen_random_uuid(),
  team             ticket_team not null,
  number           int not null,
  category_id      uuid not null references ticket_categories (id),
  requester_id     uuid not null references employees (id) on delete cascade,
  -- Who in the team has it. Null: nobody has picked it up.
  assignee_id      uuid references employees (id) on delete set null,
  subject          text not null check (char_length(subject) between 1 and 120),
  priority         ticket_priority not null default 'normal',
  status           ticket_status not null default 'open',
  -- IT tickets can point at one of the requester's assets.
  asset_id         uuid references assets (id) on delete set null,
  first_replied_at timestamptz,
  resolved_at      timestamptz,
  closed_at        timestamptz,
  created_at       timestamptz not null default now(),
  -- Last reply, note or change: the lists sort by it.
  updated_at       timestamptz not null default now(),
  unique (team, number),
  check ((status = 'resolved') = (resolved_at is not null) or status = 'closed')
);
create index tickets_queue_idx on tickets (team, status, updated_at desc);
create index tickets_requester_idx on tickets (requester_id, updated_at desc);

-- The conversation. 'note' is internal: only the team sees it.
create table ticket_messages (
  id         uuid primary key default gen_random_uuid(),
  ticket_id  uuid not null references tickets (id) on delete cascade,
  author_id  uuid references employees (id) on delete set null,
  kind       ticket_message_kind not null,
  body       text not null check (char_length(body) between 1 and 5000),
  created_at timestamptz not null default now()
);
create index ticket_messages_ticket_idx on ticket_messages (ticket_id, created_at);

-- Files on a message. The file's own name is kept for showing and downloading; storage uses a
-- random key.
create table ticket_attachments (
  id         uuid primary key default gen_random_uuid(),
  message_id uuid not null references ticket_messages (id) on delete cascade,
  upload_id  uuid not null unique references uploads (id) on delete cascade,
  file_name  text not null check (char_length(file_name) between 1 and 120),
  size_bytes int not null check (size_bytes > 0)
);
create index ticket_attachments_message_idx on ticket_attachments (message_id);

-- What happened besides messages: picked up, assigned, status and priority changes.
create table ticket_events (
  id         uuid primary key default gen_random_uuid(),
  ticket_id  uuid not null references tickets (id) on delete cascade,
  actor_id   uuid references employees (id) on delete set null,
  kind       text not null check (kind in ('created', 'picked_up', 'assigned', 'status', 'priority', 'category')),
  details    jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index ticket_events_ticket_idx on ticket_events (ticket_id, created_at);

-- One permission per team: holding it makes you one of the people who answer that team's tickets.
insert into permissions (key, description) values
  ('helpdesk.it',         'Answer IT tickets'),
  ('helpdesk.hr',         'Answer HR tickets'),
  ('helpdesk.finance',    'Answer Finance tickets'),
  ('helpdesk.facilities', 'Answer Facilities tickets');

insert into role_permissions (role_id, permission_id, scope)
select r.id, p.id, 'all'::permission_scope
from (values
  ('it', 'helpdesk.it'), ('hr', 'helpdesk.hr'), ('finance', 'helpdesk.finance'),
  ('facilities', 'helpdesk.facilities')
) as x(role, permission)
join roles r on r.key = x.role::role_key
join permissions p on p.key = x.permission;
