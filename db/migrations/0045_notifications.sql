-- 0045: in-app notifications. Every event worth knowing about lands in the recipient's bell;
-- some also go out by email, as each person chooses per kind. Emails wait in this table
-- (email_state 'pending') until the app sends them, right after the change that made them.

create type notification_kind as enum (
  'approval', 'request', 'helpdesk', 'reminder', 'people', 'onboarding', 'leaving', 'security'
);
create type notification_email_state as enum ('none', 'pending', 'sent', 'failed');

create table notifications (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references users (id) on delete cascade,
  kind         notification_kind not null,
  -- What happened, as a key: leave.requested, ticket.reply… Useful for tests and dedupe.
  type         text not null check (char_length(type) between 1 and 60),
  -- The sentence: lead + bold + rest, e.g. "" · "Rahul Verma" · " asked for leave…".
  lead         text not null default '' check (char_length(lead) <= 200),
  bold         text not null default '' check (char_length(bold) <= 200),
  rest         text not null default '' check (char_length(rest) <= 400),
  link         text check (link ~ '^/'),
  -- Ties notifications about one thing together (leave:<id>), so handling it can clear them.
  ref          text check (char_length(ref) <= 120),
  -- "Needs you": something waiting on this person until done_at.
  needs_action boolean not null default false,
  done_at      timestamptz,
  read_at      timestamptz,
  email_state  notification_email_state not null default 'none',
  emailed_at   timestamptz,
  created_at   timestamptz not null default clock_timestamp()
);
create index notifications_user_idx on notifications (user_id, created_at desc);
create index notifications_unread_idx on notifications (user_id) where read_at is null;
create index notifications_ref_idx on notifications (ref) where ref is not null;
create index notifications_email_idx on notifications (created_at) where email_state = 'pending';

-- Email choices. No row: the default for that kind (people off, the rest on). Security is
-- always emailed, whatever is stored.
create table notification_prefs (
  user_id    uuid not null references users (id) on delete cascade,
  kind       notification_kind not null,
  email      boolean not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, kind)
);
