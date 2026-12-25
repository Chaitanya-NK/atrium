-- 0028: timesheet reports, project hours and Monday reminders.

-- Who has been reminded about which week, so the daily job emails each person once a week.
create table timesheet_reminders (
  employee_id uuid not null references employees (id) on delete cascade,
  week_start  date not null check (extract(isodow from week_start) = 1),
  sent_at     timestamptz not null default now(),
  primary key (employee_id, week_start)
);

insert into permissions (key, description) values
  ('timesheet.report', 'See everyone''s hours by project and person, and download them');

insert into role_permissions (role_id, permission_id, scope)
select r.id, p.id, 'all'::permission_scope
from roles r join permissions p on p.key = 'timesheet.report'
where r.key in ('hr', 'ceo');
