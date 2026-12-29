-- 0044: exit interviews. The leaver answers a short form during notice; HR adds notes from the
-- conversation and whether it was a regretted loss. Only HR reads answers; leadership sees
-- totals and trends with no names.

create type exit_main_reason as enum (
  'pay', 'growth', 'manager', 'work_life', 'relocation', 'studies', 'personal', 'other'
);
create type exit_answer as enum ('yes', 'maybe', 'no');

create table exit_interviews (
  employee_id     uuid primary key references employees (id) on delete cascade,
  main_reason     exit_main_reason not null,
  rating_manager  smallint not null check (rating_manager between 1 and 5),
  rating_growth   smallint not null check (rating_growth between 1 and 5),
  rating_pay      smallint not null check (rating_pay between 1 and 5),
  rating_balance  smallint not null check (rating_balance between 1 and 5),
  rating_team     smallint not null check (rating_team between 1 and 5),
  work_again      exit_answer not null,
  recommend       exit_answer not null,
  change_text     text check (char_length(change_text) between 1 and 1000),
  right_text      text check (char_length(right_text) between 1 and 1000),
  submitted_at    timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create trigger exit_interviews_updated_at before update on exit_interviews
  for each row execute function set_updated_at();

create table exit_hr_notes (
  employee_id uuid primary key references employees (id) on delete cascade,
  notes       text check (char_length(notes) between 1 and 2000),
  regretted   boolean not null default false,
  updated_by  uuid references employees (id) on delete set null,
  updated_at  timestamptz not null default now()
);
create trigger exit_hr_notes_updated_at before update on exit_hr_notes
  for each row execute function set_updated_at();

-- Totals and trends without names: the CEO, and HR (who also sees answers via exits.manage).
insert into permissions (key, description) values
  ('exits.insights', 'See why people leave: totals and trends, no names');

insert into role_permissions (role_id, permission_id, scope)
select r.id, p.id, 'all'::permission_scope
from roles r, permissions p
where r.key in ('ceo', 'hr', 'admin') and p.key = 'exits.insights';
