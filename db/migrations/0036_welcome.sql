-- 0036: the joiner's welcome page. Before day 1 a joiner sends their personal details, bank
-- details (the account number arrives encrypted by the app; only its last four digits are
-- readable here), their ID proof and signed contract, and picks a welcome kit. Each ticks its
-- own to-do. Desk extras in the kit become IT tasks.

-- These now return more columns; the function files create them again.
drop function if exists onboarding_viewer(uuid, date);
drop function if exists onboarding_my_tasks(uuid, date);

alter table onboarding_template_tasks drop constraint onboarding_template_tasks_check;
alter table onboarding_template_tasks add constraint onboarding_template_tasks_link_owner check (
  link is null
  or (link = 'buddy' and owner = 'manager')
  or (link in ('laptop', 'phone', 'accessory', 'access_card') and owner = 'it')
  or (link in ('personal', 'bank', 'documents', 'kit') and owner = 'joiner')
);

-- The company checklist's joiner to-dos tick themselves from now on, on checklists already
-- started too.
update onboarding_template_tasks t set link = x.link::onboarding_link
from (values
  ('Fill in your personal details', 'personal'),
  ('Add your bank details for payroll', 'bank'),
  ('Upload your ID proof and signed contract', 'documents'),
  ('Pick your welcome kit', 'kit')
) as x(title, link)
where t.department_id is null and t.owner = 'joiner' and t.link is null and t.title = x.title;

update onboarding_tasks t set link = tt.link
from onboarding_template_tasks tt
where t.template_task_id = tt.id and t.link is null and tt.link is not null;

-- An IT task made for something picked in the welcome kit.
alter table onboarding_tasks add column kit_item text
  check (kit_item in ('monitor', 'headset', 'mouse'));

-- Private details: the person and HR. Phone and birth date live where they already were
-- (employee_profiles, employees).
create table employee_personal (
  employee_id        uuid primary key references employees (id) on delete cascade,
  address            text not null check (char_length(address) between 1 and 300),
  emergency_name     text not null check (char_length(emergency_name) between 1 and 80),
  emergency_relation text not null check (char_length(emergency_relation) between 1 and 40),
  emergency_phone    text not null check (emergency_phone ~ '^\+?[0-9 ()-]{7,20}$'),
  updated_at         timestamptz not null default now()
);
create trigger employee_personal_updated_at before update on employee_personal
  for each row execute function set_updated_at();

-- Where salary goes. account_cipher: AES-GCM by the app, with a key from Secrets Manager; the
-- database never sees the number itself.
create table employee_bank_accounts (
  employee_id    uuid primary key references employees (id) on delete cascade,
  holder_name    text not null check (char_length(holder_name) between 1 and 80),
  account_cipher text not null check (account_cipher ~ '^v1:[A-Za-z0-9+/=]+$'),
  account_last4  text not null check (account_last4 ~ '^[0-9]{4}$'),
  ifsc           text not null check (ifsc ~ '^[A-Z]{4}0[A-Z0-9]{6}$'),
  bank_name      text check (char_length(bank_name) between 1 and 80),
  updated_by     uuid references employees (id) on delete set null,
  updated_at     timestamptz not null default now()
);
create trigger employee_bank_accounts_updated_at before update on employee_bank_accounts
  for each row execute function set_updated_at();

create type onboarding_document_kind as enum ('id_proof', 'contract');

-- Files a joiner sent: in private storage, opened through a short-lived link.
create table onboarding_documents (
  id            uuid primary key default gen_random_uuid(),
  onboarding_id uuid not null references onboardings (id) on delete cascade,
  kind          onboarding_document_kind not null,
  upload_id     uuid not null unique references uploads (id) on delete cascade,
  file_name     text not null check (char_length(file_name) between 1 and 120),
  size_bytes    integer not null check (size_bytes > 0),
  added_by      uuid references employees (id) on delete set null,
  created_at    timestamptz not null default now()
);
create index onboarding_documents_onboarding_idx on onboarding_documents (onboarding_id, kind);

-- The laptops a joiner can pick from. match: how IT's stock names start, to suggest one.
create table onboarding_kit_laptops (
  key      text primary key check (key ~ '^[a-z0-9_]{1,40}$'),
  name     text not null check (char_length(name) between 1 and 80),
  specs    text check (char_length(specs) between 1 and 120),
  match    text not null check (char_length(match) between 1 and 80),
  position smallint not null default 0
);
insert into onboarding_kit_laptops (key, name, specs, match, position) values
  ('macbook_pro_14', 'MacBook Pro 14"', 'Apple M3 · 18 GB · 512 GB', 'MacBook Pro 14', 1),
  ('macbook_air_13', 'MacBook Air 13"', 'Apple M2 · 16 GB · 256 GB', 'MacBook Air 13', 2),
  ('dell_latitude', 'Dell Latitude 14', 'Windows 11 · 16 GB · 512 GB', 'Dell Latitude', 3);

create table onboarding_kits (
  onboarding_id uuid primary key references onboardings (id) on delete cascade,
  laptop        text not null references onboarding_kit_laptops (key),
  tshirt        text not null check (tshirt in ('xs', 's', 'm', 'l', 'xl', 'xxl')),
  keyboard      text not null check (keyboard in ('us', 'uk', 'in')),
  extras        text[] not null default '{}'
                check (extras <@ array['monitor', 'headset', 'mouse']::text[]),
  note          text check (char_length(note) between 1 and 200),
  updated_at    timestamptz not null default now()
);
create trigger onboarding_kits_updated_at before update on onboarding_kits
  for each row execute function set_updated_at();

insert into permissions (key, description) values
  ('bank_details.read', 'See people''s full bank account numbers');

insert into role_permissions (role_id, permission_id, scope)
select r.id, p.id, 'all'::permission_scope
from roles r, permissions p
where r.key in ('hr', 'finance') and p.key = 'bank_details.read';
