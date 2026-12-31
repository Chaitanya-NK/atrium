-- 0056: Report a concern. Anyone can report harassment (POSH), ethics and fraud, safety, or
-- unfair treatment, with their name or anonymously. Each kind is read only by its handlers: the
-- Internal Committee, the ethics officers, or HR; the CEO only once a deadline is missed.
--
-- Anonymous really means it: an anonymous concern stores no reporter at all, and its files are
-- not in uploads (which records who uploaded what). The reporter holds a random case code; only
-- its SHA-256 is stored, and it is the only way back to the case.

insert into roles (key, name) values
  ('internal_committee', 'Internal Committee'),
  ('ethics_officer', 'Ethics officer')
on conflict (key) do nothing;

create type concern_kind    as enum ('harassment', 'ethics', 'safety', 'unfair');
create type concern_status  as enum ('new', 'acknowledged', 'investigating', 'waiting', 'closed');
create type concern_outcome as enum ('upheld', 'informal', 'not_upheld', 'withdrawn');

create table concerns (
  id              uuid primary key default gen_random_uuid(),
  kind            concern_kind not null,
  anonymous       boolean not null,
  -- Named reports only. Never set for an anonymous one, not even later.
  reporter_id     uuid references employees (id) on delete set null,
  -- Anonymous reports only: sha256 of the normalised case code.
  code_hash       bytea unique,
  body            text not null check (char_length(body) between 10 and 10000),
  happened_on     date,
  place           text not null default '' check (char_length(place) <= 200),
  people          text not null default '' check (char_length(people) <= 500),
  status          concern_status not null default 'new',
  handler_id      uuid references employees (id) on delete set null,
  received_at     timestamptz not null default now(),
  acknowledge_by  date not null,
  outcome_by      date not null,
  acknowledged_at timestamptz,
  escalated_at    timestamptz,
  closed_at       timestamptz,
  outcome         concern_outcome,
  closing_note    text check (char_length(closing_note) <= 4000),
  check (anonymous = (code_hash is not null)),
  check (not anonymous or reporter_id is null),
  check ((status = 'closed') = (closed_at is not null and outcome is not null))
);
create index concerns_kind_idx on concerns (kind, status, received_at desc);
create index concerns_reporter_idx on concerns (reporter_id, received_at desc) where reporter_id is not null;

-- Messages both ways, and handlers' internal notes. A handler's message keeps who wrote it, for
-- the other handlers; the reporter sees only the group ("HR", "Internal Committee").
create table concern_messages (
  id         uuid primary key default gen_random_uuid(),
  concern_id uuid not null references concerns (id) on delete cascade,
  from_reporter boolean not null,
  handler_id uuid references employees (id) on delete set null,
  internal   boolean not null default false,
  body       text not null check (char_length(body) between 1 and 5000),
  created_at timestamptz not null default now(),
  check (not (from_reporter and internal)),
  check (not from_reporter or handler_id is null)
);
create index concern_messages_idx on concern_messages (concern_id, created_at);

-- Evidence, in S3 under concerns/. Linked to the case (and the message it came with), never to
-- who uploaded it. pending until the browser has finished the upload.
create table concern_files (
  id           uuid primary key default gen_random_uuid(),
  concern_id   uuid not null references concerns (id) on delete cascade,
  message_id   uuid references concern_messages (id) on delete cascade,
  from_reporter boolean not null,
  storage_key  text not null unique,
  file_name    text not null check (char_length(file_name) between 1 and 120),
  size_bytes   int not null check (size_bytes > 0),
  content_type text not null,
  ready        boolean not null default false,
  created_at   timestamptz not null default now()
);
create index concern_files_idx on concern_files (concern_id, created_at);

-- Wrong case codes, to slow down guessing. Only failures are kept, never which case a right
-- code opened, and only for a day.
create table concern_code_misses (
  user_id uuid not null references users (id) on delete cascade,
  at      timestamptz not null default now()
);
create index concern_code_misses_idx on concern_code_misses (user_id, at);

insert into permissions (key, description) values
  ('concern.harassment', 'Handle harassment concerns (Internal Committee)'),
  ('concern.ethics', 'Handle ethics and fraud concerns'),
  ('concern.general', 'Handle safety and unfair-treatment concerns'),
  ('concern.escalated', 'See concerns that missed a deadline'),
  ('concern.report', 'See the concerns report: counts only');
insert into role_permissions (role_id, permission_id, scope)
select r.id, p.id, 'all'
from (values ('internal_committee', 'concern.harassment'), ('ethics_officer', 'concern.ethics'),
             ('hr', 'concern.general'), ('ceo', 'concern.escalated'), ('hr', 'concern.report'),
             ('ceo', 'concern.report')) as x(role, permission)
join roles r on r.key = x.role::role_key
join permissions p on p.key = x.permission;
