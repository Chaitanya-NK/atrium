-- 0038: the manager's first-week plan, which the joiner reads on their welcome page, and the
-- onboarding emails: a morning digest of tasks due, a nudge to joiners two days before day 1,
-- and a note to the manager when the joiner has done everything before day 1. The log makes
-- each of them go out once.

-- Now returns the checklist it changed, so the app can check whether the joiner is ready.
drop function if exists onboarding_set_done(uuid, uuid, boolean);

alter table onboarding_template_tasks drop constraint onboarding_template_tasks_link_owner;
alter table onboarding_template_tasks add constraint onboarding_template_tasks_link_owner check (
  link is null
  or (link in ('buddy', 'plan') and owner = 'manager')
  or (link in ('laptop', 'phone', 'accessory', 'access_card') and owner = 'it')
  or (link in ('personal', 'bank', 'documents', 'kit') and owner = 'joiner')
);

update onboarding_template_tasks t set link = 'plan'
where t.department_id is null and t.owner = 'manager' and t.link is null
  and t.title = 'Write the first-week plan';
update onboarding_tasks t set link = tt.link
from onboarding_template_tasks tt
where t.template_task_id = tt.id and t.link is null and tt.link = 'plan';

-- The joiner's first five working days, one line each and optional notes. day 1 is the start
-- date (or the first weekday after it).
create table onboarding_plan_days (
  onboarding_id uuid not null references onboardings (id) on delete cascade,
  day           smallint not null check (day between 1 and 5),
  title         text not null check (char_length(title) between 1 and 120),
  details       text check (char_length(details) between 1 and 600),
  updated_by    uuid references employees (id) on delete set null,
  updated_at    timestamptz not null default now(),
  primary key (onboarding_id, day)
);

create table onboarding_email_log (
  id            uuid primary key default gen_random_uuid(),
  kind          text not null check (kind in ('digest', 'nudge', 'ready')),
  recipient_id  uuid not null references employees (id) on delete cascade,
  onboarding_id uuid references onboardings (id) on delete cascade,
  sent_on       date not null,
  created_at    timestamptz not null default now(),
  check ((kind = 'digest') = (onboarding_id is null))
);
-- One digest a person a day; one nudge and one "ready" note a checklist.
create unique index onboarding_email_log_digest_key on onboarding_email_log (recipient_id, sent_on)
  where kind = 'digest';
create unique index onboarding_email_log_once_key on onboarding_email_log (onboarding_id, kind)
  where kind in ('nudge', 'ready');
