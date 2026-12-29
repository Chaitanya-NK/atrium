-- 0049: announcements. HR, the CEO and admins post news to everyone or to chosen departments,
-- offices and teams; it can wait for a set time, end on a date, sit on Home as a banner, and
-- ask people to confirm they've read it. Moments stops taking announcements: published ones for
-- everyone still show in its feed, as a card pointing here.

create table announcements (
  id           uuid primary key default gen_random_uuid(),
  title        text not null check (char_length(title) between 1 and 120),
  body         text not null check (char_length(body) between 1 and 5000),
  created_by   uuid not null references employees (id),
  -- Not yet shown to anyone; publish_at is when it would go out.
  draft        boolean not null default false,
  publish_at   timestamptz not null default now(),
  -- The last day it's current: after it, it moves to Past and leaves Home.
  ends_on      date,
  audience_all boolean not null default true,
  pinned       boolean not null default false,
  needs_ack    boolean not null default false,
  email_all    boolean not null default false,
  -- When its notifications (and the Moments card) went out. Null: not yet.
  sent_at      timestamptz,
  moment_id    uuid references moments (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index announcements_publish_idx on announcements (publish_at desc) where not draft;
create index announcements_unsent_idx on announcements (publish_at) where not draft and sent_at is null;

create table announcement_audience (
  announcement_id uuid not null references announcements (id) on delete cascade,
  kind            text not null check (kind in ('department', 'location', 'team')),
  ref_id          uuid not null,
  primary key (announcement_id, kind, ref_id)
);

create table announcement_reads (
  announcement_id  uuid not null references announcements (id) on delete cascade,
  employee_id      uuid not null references employees (id) on delete cascade,
  opened_at        timestamptz,
  confirmed_at     timestamptz,
  banner_closed_at timestamptz,
  primary key (announcement_id, employee_id)
);
create index announcement_reads_employee_idx on announcement_reads (employee_id);

insert into permissions (key, description) values
  ('announcement.manage', 'Post and manage announcements and company events');
insert into role_permissions (role_id, permission_id, scope)
select r.id, p.id, 'all'
from roles r cross join permissions p
where r.key in ('hr', 'ceo', 'admin') and p.key = 'announcement.manage';

-- Announcements now have their own page: Moments stops offering them.
delete from role_permissions
where permission_id = (select id from permissions where key = 'moment.announcement.create');

-- Earlier Moments announcements move here (their post, comments and reactions stay in Moments).
insert into announcements (title, body, created_by, publish_at, audience_all, sent_at, moment_id,
                           created_at)
select left(split_part(btrim(m.body), E'\n', 1), 120),
       left(btrim(m.body), 5000),
       m.author_id, m.created_at, true, m.created_at, m.id, m.created_at
from moments m
where m.kind = 'announcement' and btrim(m.body) <> '';
