-- 0041: the company's policies. HR uploads each as a PDF and says whether people must confirm
-- they've read it. A new version can ask everyone to confirm again, or (for a typo) let earlier
-- confirmations count. Old versions stay readable. Only when someone confirmed is recorded.

create type policy_category as enum ('people', 'it', 'finance', 'other');

create table policies (
  id          uuid primary key default gen_random_uuid(),
  title       text not null unique check (char_length(title) between 1 and 120),
  category    policy_category not null,
  needs_ack   boolean not null,
  retired_at  timestamptz,
  created_by  uuid references employees (id) on delete set null,
  created_at  timestamptz not null default now()
);

create table policy_versions (
  id           uuid primary key default gen_random_uuid(),
  policy_id    uuid not null references policies (id) on delete cascade,
  version      integer not null check (version > 0),
  upload_id    uuid not null unique references uploads (id) on delete cascade,
  file_name    text not null check (char_length(file_name) between 1 and 120),
  size_bytes   integer not null check (size_bytes > 0),
  changes      text check (char_length(changes) between 1 and 600),
  -- Everyone confirms this version again (the first version always asks).
  asks_again   boolean not null,
  confirm_by   date,
  published_by uuid references employees (id) on delete set null,
  published_at timestamptz not null default now(),
  unique (policy_id, version),
  check (version > 1 or asks_again)
);

-- Someone confirmed one version.
create table policy_acks (
  policy_id   uuid not null references policies (id) on delete cascade,
  employee_id uuid not null references employees (id) on delete cascade,
  version     integer not null,
  acked_at    timestamptz not null default now(),
  primary key (policy_id, employee_id, version)
);
create index policy_acks_employee_idx on policy_acks (employee_id);

-- One "please confirm" reminder a policy a day.
create table policy_reminders (
  policy_id uuid not null references policies (id) on delete cascade,
  sent_on   date not null,
  sent_by   uuid references employees (id) on delete set null,
  primary key (policy_id, sent_on)
);

insert into permissions (key, description) values
  ('policies.manage', 'Publish policies and new versions, and see who has confirmed them');

insert into role_permissions (role_id, permission_id, scope)
select r.id, p.id, 'all'::permission_scope
from roles r, permissions p
where r.key in ('hr', 'admin') and p.key = 'policies.manage';

-- Joiners confirm the policies before day 1, on their welcome page.
alter table onboarding_template_tasks drop constraint onboarding_template_tasks_link_owner;
alter table onboarding_template_tasks add constraint onboarding_template_tasks_link_owner check (
  link is null
  or (link in ('buddy', 'plan') and owner = 'manager')
  or (link in ('laptop', 'phone', 'accessory', 'access_card') and owner = 'it')
  or (link in ('personal', 'bank', 'documents', 'kit', 'policies') and owner = 'joiner')
);

insert into onboarding_template_tasks (title, hint, owner, due_days, joiner_sees, link)
values ('Read and confirm the company policies', 'Code of conduct, leave, IT and data security',
        'joiner', -2, true, 'policies');
