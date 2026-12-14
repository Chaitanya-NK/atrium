create type celebration_kind as enum ('birthday', 'anniversary', 'new_joiner');

-- One wish per person, per celebration, per year. Next year's birthday starts fresh.
create table celebration_wishes (
  celebrant_id uuid not null references employees(id) on delete cascade,
  kind         celebration_kind not null,
  year         smallint not null,
  wisher_id    uuid not null references employees(id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (celebrant_id, kind, year, wisher_id)
);