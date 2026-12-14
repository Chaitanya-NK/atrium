create type upload_status as enum ('pending', 'attached');

create table uploads (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null references employees(id) on delete cascade,
  storage_key  text not null unique,
  content_type text not null,
  status       upload_status not null default 'pending',
  created_at   timestamptz not null default now()
);
-- Only pending rows are ever counted, so index only those.
create index uploads_pending_idx on uploads (owner_id, created_at) where status = 'pending';

create table moment_images (
  moment_id uuid not null references moments(id) on delete cascade,
  upload_id uuid not null unique references uploads(id) on delete cascade,
  position  smallint not null check (position between 1 and 4),
  primary key (moment_id, position)
);

-- A post can now be photos only, so the body may be empty.
alter table moments drop constraint moments_body_check;
alter table moments add constraint moments_body_check check (char_length(body) <= 2000);