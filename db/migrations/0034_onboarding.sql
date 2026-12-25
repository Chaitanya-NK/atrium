-- 0034: onboarding. Every joiner gets a checklist when HR adds them: the company's tasks plus
-- their department's, each owned by HR, IT, their manager, the joiner or their buddy, and due a
-- number of days before or after the start date. HR sees everyone; the others see their own
-- tasks.

create type onboarding_owner as enum ('hr', 'it', 'manager', 'joiner', 'buddy');
-- Tasks that tick themselves: 'buddy' when a buddy is picked, an asset kind when IT hands one
-- of that kind to the joiner.
create type onboarding_link as enum ('buddy', 'laptop', 'phone', 'accessory', 'access_card');

-- The tasks every joiner starts with. department_id null: the company's, for everyone.
create table onboarding_template_tasks (
  id            uuid primary key default gen_random_uuid(),
  department_id uuid references departments (id) on delete cascade,
  title         text not null check (char_length(title) between 1 and 80),
  hint          text check (char_length(hint) between 1 and 160),
  owner         onboarding_owner not null,
  -- Days from the start date: -7 is a week before, 0 is day 1.
  due_days      integer not null check (due_days between -60 and 60),
  -- Shown on the joiner's welcome page; otherwise only the people doing it see it.
  joiner_sees   boolean not null default false,
  link          onboarding_link,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  -- A buddy is the manager's to pick; assets are IT's to hand out.
  check (link is null or (link = 'buddy' and owner = 'manager') or (link <> 'buddy' and owner = 'it'))
);
create index onboarding_template_tasks_department_idx on onboarding_template_tasks (department_id);
create trigger onboarding_template_tasks_updated_at before update on onboarding_template_tasks
  for each row execute function set_updated_at();

-- One joiner's checklist. Moves with the employee's join date.
create table onboardings (
  id          uuid primary key default gen_random_uuid(),
  employee_id uuid not null unique references employees (id) on delete cascade,
  start_date  date not null,
  buddy_id    uuid references employees (id) on delete set null,
  -- The HR person looking after them: whoever added them.
  hr_id       uuid references employees (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (buddy_id is distinct from employee_id)
);
create index onboardings_start_idx on onboardings (start_date);
create index onboardings_buddy_idx on onboardings (buddy_id) where buddy_id is not null;
create trigger onboardings_updated_at before update on onboardings
  for each row execute function set_updated_at();

-- The tasks on it: copied from the templates when it starts (later template changes don't
-- reach it), plus one-off tasks someone added just for this person.
create table onboarding_tasks (
  id               uuid primary key default gen_random_uuid(),
  onboarding_id    uuid not null references onboardings (id) on delete cascade,
  template_task_id uuid references onboarding_template_tasks (id) on delete set null,
  title            text not null check (char_length(title) between 1 and 80),
  hint             text check (char_length(hint) between 1 and 160),
  owner            onboarding_owner not null,
  due_date         date not null,
  joiner_sees      boolean not null default false,
  link             onboarding_link,
  done_at          timestamptz,
  done_by          uuid references employees (id) on delete set null,
  -- Someone added it just for this person (null: it came from a template).
  added_by         uuid references employees (id) on delete set null,
  one_off          boolean not null default false,
  created_at       timestamptz not null default now(),
  check (done_at is not null or done_by is null)
);
create index onboarding_tasks_onboarding_idx on onboarding_tasks (onboarding_id, due_date);

insert into permissions (key, description) values
  ('onboarding.manage', 'See every joiner''s checklist and change the checklist templates'),
  ('onboarding.it',     'Do IT''s onboarding tasks: laptops, accounts and access');

insert into role_permissions (role_id, permission_id, scope)
select r.id, p.id, x.scope::permission_scope
from (values
  ('hr',    'onboarding.manage', 'all'),
  ('admin', 'onboarding.manage', 'all'),
  ('it',    'onboarding.it',     'all'),
  ('admin', 'onboarding.it',     'all')
) as x(role, permission, scope)
join roles r on r.key = x.role::role_key
join permissions p on p.key = x.permission;

-- The company's checklist, to start from. HR changes it on the templates page.
insert into onboarding_template_tasks (title, hint, owner, due_days, joiner_sees, link) values
  ('Send the offer letter and contract', 'The signed copy comes back before day 1', 'hr', -10, false, null),
  ('Fill in your personal details', 'Address, date of birth, emergency contact', 'joiner', -7, true, null),
  ('Add your bank details for payroll', 'Only HR and Finance see these', 'joiner', -7, true, null),
  ('Pick your welcome kit', 'Laptop, T-shirt size and desk extras', 'joiner', -7, true, null),
  ('Upload your ID proof and signed contract', 'PAN, Aadhaar and the contract, as PDF or photo', 'joiner', -5, true, null),
  ('Pick a buddy', 'Someone on the team to show them around', 'manager', -5, false, 'buddy'),
  ('Write the first-week plan', 'Day by day, so they know what to expect', 'manager', -3, false, null),
  ('Laptop ready on their desk', 'Set up, updated and charged', 'it', -2, false, 'laptop'),
  ('Email and Slack accounts', 'Add them to their team''s channels', 'it', -2, false, null),
  ('Office access card', 'Waiting at reception on day 1', 'it', 0, false, 'access_card'),
  ('Welcome and office tour', 'Policies, payroll dates and where things are', 'hr', 0, true, null),
  ('Lunch on day one', 'Show them around and introduce the team', 'buddy', 0, true, null),
  ('First-week check-in', 'How is it going, and what would help', 'manager', 4, true, null),
  ('30-day check-in', 'Notes stay private to the manager and HR', 'manager', 29, true, null);
