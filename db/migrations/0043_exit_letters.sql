-- 0043: relieving and experience letters. Atrium drafts each leaver's letters from HR's
-- templates; HR reviews and approves them; the daily job turns approved letters into PDFs on the
-- last working day, files them in the person's documents and emails them, to a personal address
-- too, because the work account closes the day after.

create type exit_letter_kind as enum ('relieving', 'experience');

-- The wording. {fields} are filled in per person; exit_letters_fields() lists the allowed ones.
create table exit_letter_templates (
  kind       exit_letter_kind primary key,
  heading    text not null check (char_length(heading) between 1 and 80),
  body       text not null check (char_length(body) between 1 and 4000),
  updated_by uuid references employees (id) on delete set null,
  updated_at timestamptz not null default now()
);
create trigger exit_letter_templates_updated_at before update on exit_letter_templates
  for each row execute function set_updated_at();

insert into exit_letter_templates (kind, heading, body) values
  ('relieving', 'Relieving letter',
   E'This is to confirm that {name} (employee ID {employee_id}) worked with us as {title} in the {department} team from {join_date} to {last_day}.\n\n{exit_reason} {first_name} has been relieved of {his_her} duties at the close of business on {last_day}, and has handed over {his_her} responsibilities and company property.\n\nWe wish {him_her} every success.'),
  ('experience', 'Experience letter',
   E'This is to certify that {name} worked with us from {join_date} to {last_day}. {first_name}''s last role was {title} in the {department} team.\n\nDuring this time {first_name} was a valued member of the team. We thank {him_her} for {his_her} contributions and wish {him_her} well in {his_her} career.');

-- One row: the letterhead and who usually signs.
create table exit_letter_settings (
  id           boolean primary key default true check (id),
  company_name text not null check (char_length(company_name) between 1 and 120),
  address      text not null check (char_length(address) between 1 and 200),
  signatory_id uuid references employees (id) on delete set null,
  updated_by   uuid references employees (id) on delete set null,
  updated_at   timestamptz not null default now()
);
create trigger exit_letter_settings_updated_at before update on exit_letter_settings
  for each row execute function set_updated_at();
insert into exit_letter_settings (company_name, address)
values ('Lumen Technologies Pvt Ltd', 'Plot 42, HITEC City, Hyderabad 500081');

-- Where a leaver's letters go besides their work email. Only the person (while leaving) and HR.
create table exit_contacts (
  employee_id    uuid primary key references employees (id) on delete cascade,
  personal_email text not null check (char_length(personal_email) <= 254
                                      and personal_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  updated_by     uuid references employees (id) on delete set null,
  updated_at     timestamptz not null default now()
);
create trigger exit_contacts_updated_at before update on exit_contacts
  for each row execute function set_updated_at();

-- A leaver's letter. No row: the template as it stands. heading/body: HR's own wording for this
-- person. approved_*: the exact wording and signatory frozen on approval, which is what's sent.
create table exit_letters (
  id                 uuid primary key default gen_random_uuid(),
  employee_id        uuid not null references employees (id) on delete cascade,
  kind               exit_letter_kind not null,
  heading            text check (char_length(heading) between 1 and 80),
  body               text check (char_length(body) between 1 and 4000),
  signatory_id       uuid references employees (id) on delete set null,
  approved_heading   text,
  approved_body      text,
  approved_signatory uuid references employees (id) on delete set null,
  approved_by        uuid references employees (id) on delete set null,
  approved_at        timestamptz,
  sent_at            timestamptz,
  document_id        uuid references employee_documents (id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (employee_id, kind),
  check ((heading is null) = (body is null)),
  check ((approved_at is null) = (approved_body is null)),
  check (sent_at is null or approved_at is not null)
);
create trigger exit_letters_updated_at before update on exit_letters
  for each row execute function set_updated_at();
create index exit_letters_unsent_idx on exit_letters (employee_id)
  where approved_at is not null and sent_at is null;

-- One reminder a day to HR about letters still to approve.
create table exit_letter_reminders (
  day date primary key,
  sent_at timestamptz not null default now()
);

insert into permissions (key, description) values
  ('exits.manage', 'Edit letter templates, approve leavers'' letters and read exit interviews');

insert into role_permissions (role_id, permission_id, scope)
select r.id, p.id, 'all'::permission_scope
from roles r, permissions p
where r.key in ('hr', 'admin') and p.key = 'exits.manage';
