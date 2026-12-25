-- 0033: helpdesk due times, ratings, handing tickets to another team, and the report.
--   * Each priority has a first-reply and a fixed-by target, in plain clock minutes from when
--     the ticket came in. Time spent waiting on the person doesn't count towards fixed-by.
--   * A resolved ticket closes by itself after 7 days; until then the person can reopen it.
--   * The person rates a resolved ticket from 1 to 5, until a week after it closes.

create table ticket_priority_targets (
  priority      ticket_priority primary key,
  reply_minutes int not null check (reply_minutes > 0),
  fix_minutes   int not null check (fix_minutes > 0)
);
insert into ticket_priority_targets values
  ('urgent', 60, 240), ('high', 240, 1440), ('normal', 1440, 4320), ('low', 2880, 7200);

alter table tickets
  -- The clock: while waiting on the person, waiting_since is set; when that ends, the time is
  -- added to paused_seconds. A trigger keeps both right, whatever changed the status.
  add column waiting_since  timestamptz,
  add column paused_seconds int not null default 0 check (paused_seconds >= 0),
  -- Set when it's resolved: was it fixed later than its fixed-by time?
  add column fixed_late     boolean,
  add column rating         smallint check (rating between 1 and 5),
  add column rating_comment text check (char_length(rating_comment) <= 500),
  add column rated_at       timestamptz,
  add check (rating is not null or rating_comment is null);

alter table ticket_events drop constraint ticket_events_kind_check;
alter table ticket_events add constraint ticket_events_kind_check check (kind in (
  'created', 'picked_up', 'assigned', 'status', 'priority', 'category', 'moved', 'reopened',
  'rated', 'closed'));

insert into permissions (key, description) values
  ('helpdesk.report', 'See the helpdesk report for every team');
insert into role_permissions (role_id, permission_id, scope)
select r.id, p.id, 'all'::permission_scope
from (values ('hr'), ('ceo'), ('admin')) as x(role)
join roles r on r.key = x.role::role_key
join permissions p on p.key = 'helpdesk.report';

-- These return due times and ratings now: drop them so the functions step can re-create them.
drop function if exists helpdesk_my_tickets(uuid);
drop function if exists helpdesk_queue(uuid, ticket_team);
drop function if exists helpdesk_get(uuid, uuid);
