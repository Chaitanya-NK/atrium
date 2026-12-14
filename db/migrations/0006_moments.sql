create table moments (
  id         uuid primary key default gen_random_uuid(),
  author_id  uuid not null references employees(id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Matches the feed's sort order exactly, so "older than X" is an index range scan.
create index moments_feed_idx on moments (created_at desc, id desc);

create trigger moments_set_updated_at
  before update on moments
  for each row execute function set_updated_at();

create table moment_likes (
  moment_id   uuid not null references moments(id) on delete cascade,
  employee_id uuid not null references employees(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (moment_id, employee_id)
);