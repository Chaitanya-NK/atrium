create table moment_comments (
  id         uuid primary key default gen_random_uuid(),
  moment_id  uuid not null references moments(id) on delete cascade,
  author_id  uuid not null references employees(id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
-- "All comments of this post, oldest first" is the only query, so index exactly that.
create index moment_comments_moment_idx on moment_comments (moment_id, created_at, id);