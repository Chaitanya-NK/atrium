-- 0029: assets. Laptops, phones, accessories, access cards and keys: who has each one, and
-- everything that happened to it. IT changes them; HR and the CEO see everything; managers see
-- what their people have; everyone sees their own.

create type asset_kind      as enum ('laptop', 'phone', 'accessory', 'access_card', 'key');
create type asset_status    as enum ('in_stock', 'in_use', 'in_repair', 'retired', 'lost');
create type asset_condition as enum ('good', 'needs_repair', 'damaged', 'not_returned');
create type asset_event_kind as enum (
  'added', 'assigned', 'returned', 'sent_to_repair', 'back_from_repair', 'retired', 'lost',
  'found', 'updated'
);

create table assets (
  id             uuid primary key default gen_random_uuid(),
  -- The sticker on it: the kind's prefix and a number, like LT-014. asset_tag_prefix() keeps
  -- the prefix in step with the kind.
  tag            text not null check (tag ~ '^(LT|PH|AC|CD|KY)-[0-9]{2,4}$'),
  kind           asset_kind not null,
  -- The model, as people say it: MacBook Pro 14" M3.
  name           text not null check (char_length(name) between 1 and 80),
  serial         text check (char_length(serial) between 1 and 60),
  -- Memory, storage, size: 18 GB · 512 GB.
  specs          text check (char_length(specs) between 1 and 120),
  location_id    uuid references locations (id) on delete set null,
  status         asset_status not null default 'in_stock',
  -- Who has it. Someone in repair can keep their name on it, so it goes back to them.
  holder_id      uuid references employees (id) on delete restrict,
  assigned_on    date,
  -- What went with it: charger, sleeve.
  handed_with    text check (char_length(handed_with) between 1 and 120),
  purchased_on   date,
  cost           numeric(12, 2) check (cost >= 0),
  warranty_until date,
  -- IT's own notes: the people who have it don't see them.
  notes          text check (char_length(notes) <= 1000),
  created_by     uuid references employees (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check (status <> 'in_use' or holder_id is not null),
  check (status not in ('in_stock', 'retired', 'lost') or holder_id is null),
  check ((holder_id is null) = (assigned_on is null)),
  check (holder_id is not null or handed_with is null)
);
create unique index assets_tag_key on assets (tag);
create unique index assets_serial_key on assets (kind, lower(serial)) where serial is not null;
create index assets_holder_idx on assets (holder_id) where holder_id is not null;

-- The asset's story, newest last. employee_id: the person it was about (who got it, who gave
-- it back). Kept when the asset changes, so the history never rewrites itself.
create table asset_events (
  id          uuid primary key default gen_random_uuid(),
  asset_id    uuid not null references assets (id) on delete cascade,
  kind        asset_event_kind not null,
  employee_id uuid references employees (id) on delete set null,
  condition   asset_condition,
  note        text check (char_length(note) <= 300),
  -- For 'updated': which fields changed, { field: [before, after] }.
  changes     jsonb,
  happened_on date not null,
  actor_id    uuid references employees (id) on delete set null,
  created_at  timestamptz not null default now()
);
create index asset_events_asset_idx on asset_events (asset_id, happened_on, created_at);
create index asset_events_employee_idx on asset_events (employee_id);

insert into permissions (key, description) values
  ('asset.read',   'See assets and who has them'),
  ('asset.manage', 'Add, assign, take back and repair assets');

insert into role_permissions (role_id, permission_id, scope)
select r.id, p.id, x.scope::permission_scope
from (values
  ('manager', 'asset.read',   'team'),
  ('hr',      'asset.read',   'all'),
  ('ceo',     'asset.read',   'all'),
  ('it',      'asset.read',   'all'),
  ('it',      'asset.manage', 'all'),
  ('admin',   'asset.read',   'all'),
  ('admin',   'asset.manage', 'all')
) as x(role, permission, scope)
join roles r on r.key = x.role::role_key
join permissions p on p.key = x.permission;
