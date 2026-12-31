-- 0052: the knowledge base. One space per helpdesk team (IT, HR, Finance, Facilities), written
-- by the people who answer that team's tickets (helpdesk.<team>) and by admins
-- (knowledge.manage). Entries are articles (rich text), FAQs (a question and a short answer) or
-- files. Drafts stay hidden until published; every publish keeps a version. Each entry has a
-- review interval, and its owner is reminded when it's due.

create type kb_kind as enum ('article', 'faq', 'file');

create table kb_entries (
  id              uuid primary key default gen_random_uuid(),
  space           ticket_team not null,
  kind            kb_kind not null,
  -- What readers see (until the first publish: the draft itself, which nobody else sees).
  title           text not null check (char_length(title) between 1 and 160),
  -- Cleaned HTML for an article; plain text for an FAQ's answer or a file's description.
  body            text not null default '' check (char_length(body) <= 200000),
  -- The body as plain text, for search and reading time.
  body_text       text not null default '' check (char_length(body_text) <= 100000),
  -- Changes saved after the first publish but not published yet.
  draft_title     text check (char_length(draft_title) between 1 and 160),
  draft_body      text check (char_length(draft_body) <= 200000),
  draft_body_text text check (char_length(draft_body_text) <= 100000),
  policy_id       uuid references policies (id) on delete set null,
  owner_id        uuid not null references employees (id),
  audience_all    boolean not null default true,
  review_months   integer not null default 6 check (review_months in (1, 3, 6, 12)),
  -- Last published or marked as still right.
  reviewed_on     date,
  -- When the owner was told a review is due (cleared by the next review).
  review_told_at  timestamptz,
  -- First published. Null: only a draft.
  published_at    timestamptz,
  version         integer not null default 0,
  created_by      uuid not null references employees (id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index kb_entries_space_idx on kb_entries (space, kind);

create table kb_versions (
  entry_id     uuid not null references kb_entries (id) on delete cascade,
  version      integer not null,
  title        text not null,
  body         text not null,
  body_text    text not null,
  note         text not null default '' check (char_length(note) <= 200),
  published_by uuid not null references employees (id),
  published_at timestamptz not null default now(),
  primary key (entry_id, version)
);

create table kb_audience (
  entry_id uuid not null references kb_entries (id) on delete cascade,
  kind     text not null check (kind in ('department', 'location', 'team')),
  ref_id   uuid not null,
  primary key (entry_id, kind, ref_id)
);

-- Files: a file entry's file, or an article's attachments.
create table kb_files (
  id         uuid primary key default gen_random_uuid(),
  entry_id   uuid not null references kb_entries (id) on delete cascade,
  upload_id  uuid not null unique references uploads (id) on delete cascade,
  file_name  text not null check (char_length(file_name) between 1 and 160),
  size_bytes integer not null check (size_bytes > 0),
  added_at   timestamptz not null default clock_timestamp()
);
create index kb_files_entry_idx on kb_files (entry_id, added_at);

-- Pictures inside articles, shown through /api/v1/knowledge/images/<upload id>.
create table kb_images (
  upload_id  uuid primary key references uploads (id) on delete cascade,
  space      ticket_team not null,
  created_at timestamptz not null default now()
);

create table kb_votes (
  entry_id    uuid not null references kb_entries (id) on delete cascade,
  employee_id uuid not null references employees (id) on delete cascade,
  helpful     boolean not null,
  voted_at    timestamptz not null default now(),
  primary key (entry_id, employee_id)
);

-- One read per person per day.
create table kb_reads (
  entry_id    uuid not null references kb_entries (id) on delete cascade,
  employee_id uuid not null references employees (id) on delete cascade,
  day         date not null,
  primary key (entry_id, employee_id, day)
);
create index kb_reads_day_idx on kb_reads (day);

insert into permissions (key, description) values
  ('knowledge.manage', 'Write and manage every knowledge base space');
insert into role_permissions (role_id, permission_id, scope)
select r.id, p.id, 'all'
from roles r cross join permissions p
where r.key = 'admin' and p.key = 'knowledge.manage';
