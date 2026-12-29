-- 0047: global search (⌘K). Trigram matching makes people search forgive a typo ("prya" finds
-- Priya), and each person keeps their last few things opened from search.

create extension if not exists pg_trgm;

create index users_name_trgm_idx on users using gin (lower(name) gin_trgm_ops);
create index skills_name_trgm_idx on skills using gin (lower(name) gin_trgm_ops);

create table search_recent (
  user_id  uuid not null references users (id) on delete cascade,
  -- person and record carry their own label and link; the app rebuilds pages, actions and
  -- settings from its own list, so their names follow the language and the person's access.
  kind     text not null check (kind in ('person', 'page', 'action', 'setting', 'record')),
  ref      text not null check (char_length(ref) between 1 and 120),
  label    text check (char_length(label) <= 200),
  detail   text check (char_length(detail) <= 200),
  href     text check (href ~ '^/' and char_length(href) <= 300),
  used_at  timestamptz not null default clock_timestamp(),
  primary key (user_id, kind, ref)
);
create index search_recent_user_idx on search_recent (user_id, used_at desc);
