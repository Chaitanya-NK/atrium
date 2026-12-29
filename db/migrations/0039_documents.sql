-- 0039: everyone's documents in one place: ID and address proofs, contract and letters,
-- education and past jobs, payroll and tax forms. The person and HR add and open them;
-- managers never see them. HR keeps a list of documents everyone must have. What a joiner sends
-- on their welcome page is one of these documents too, so onboarding's own table goes.

create type document_category as enum ('id', 'contract', 'education', 'payroll');
create type document_source as enum ('self', 'hr', 'welcome');

-- What HR needs from everyone, like PAN card or signed contract.
create table required_document_types (
  id         uuid primary key default gen_random_uuid(),
  title      text not null unique check (char_length(title) between 1 and 80),
  category   document_category not null,
  position   smallint not null default 0,
  created_at timestamptz not null default now()
);
insert into required_document_types (title, category, position) values
  ('PAN card', 'id', 1),
  ('Aadhaar', 'id', 2),
  ('Address proof', 'id', 3),
  ('Signed contract', 'contract', 4),
  ('Highest degree', 'education', 5);

create table employee_documents (
  id               uuid primary key default gen_random_uuid(),
  employee_id      uuid not null references employees (id) on delete cascade,
  category         document_category not null,
  title            text not null check (char_length(title) between 1 and 120),
  -- Which required document this is, if any.
  required_type_id uuid references required_document_types (id) on delete set null,
  upload_id        uuid not null unique references uploads (id) on delete cascade,
  file_name        text not null check (char_length(file_name) between 1 and 120),
  size_bytes       integer not null check (size_bytes > 0),
  source           document_source not null,
  -- Sent from the welcome page as this onboarding to-do's ID proof or contract.
  onboarding_kind  onboarding_document_kind,
  added_by         uuid references employees (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  check ((source = 'welcome') = (onboarding_kind is not null))
);
create index employee_documents_employee_idx on employee_documents (employee_id, category);
create trigger employee_documents_updated_at before update on employee_documents
  for each row execute function set_updated_at();

-- Who added, renamed or removed what, for the person's page.
create table employee_document_events (
  id          uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees (id) on delete cascade,
  kind        text not null check (kind in ('added', 'changed', 'removed')),
  title       text not null,
  actor_id    uuid references employees (id) on delete set null,
  -- The moment itself, not the transaction's: two changes in one go keep their order.
  created_at  timestamptz not null default clock_timestamp()
);
create index employee_document_events_employee_idx on employee_document_events (employee_id, created_at desc);

-- One "please send these" reminder a person a day.
create table document_reminders (
  employee_id uuid not null references employees (id) on delete cascade,
  sent_on     date not null,
  sent_by     uuid references employees (id) on delete set null,
  primary key (employee_id, sent_on)
);

-- Welcome-page documents move over, then onboarding's table goes.
insert into employee_documents (employee_id, category, title, required_type_id, upload_id,
                                file_name, size_bytes, source, onboarding_kind, added_by,
                                created_at)
select o.employee_id,
       case d.kind when 'contract' then 'contract' else 'id' end::document_category,
       case d.kind when 'contract' then 'Signed contract'
            else left(regexp_replace(d.file_name, '\.[A-Za-z0-9]+$', ''), 120) end,
       case d.kind when 'contract' then (select id from required_document_types where title = 'Signed contract') end,
       d.upload_id, d.file_name, d.size_bytes, 'welcome', d.kind, d.added_by, d.created_at
from onboarding_documents d
join onboardings o on o.id = d.onboarding_id;

drop table onboarding_documents;

insert into permissions (key, description) values
  ('documents.manage', 'See and add everyone''s documents, and set the documents everyone needs');

insert into role_permissions (role_id, permission_id, scope)
select r.id, p.id, 'all'::permission_scope
from roles r, permissions p
where r.key in ('hr', 'admin') and p.key = 'documents.manage';
