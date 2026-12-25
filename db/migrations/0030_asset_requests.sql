-- 0030: asset requests. Anyone can ask IT for something new or report a problem with what
-- they have; IT gives them something from stock, sends it to repair, says it's handled, or
-- declines with a reason.

create type asset_request_kind   as enum ('new', 'problem');
create type asset_request_status as enum ('waiting', 'done', 'declined', 'cancelled');

create table asset_requests (
  id            uuid primary key default gen_random_uuid(),
  employee_id   uuid not null references employees (id) on delete cascade,
  kind          asset_request_kind not null,
  -- 'new': the kind of thing they want.
  asset_kind    asset_kind,
  -- 'problem': the asset it's about. 'new', once done: what they were given.
  asset_id      uuid references assets (id) on delete cascade,
  details       text not null check (char_length(details) between 1 and 500),
  -- 'new': why they need it.
  reason        text check (char_length(reason) <= 300),
  status        asset_request_status not null default 'waiting',
  decided_by    uuid references employees (id) on delete set null,
  decided_at    timestamptz,
  -- IT's answer: why it was declined, or what was done.
  decision_note text check (char_length(decision_note) <= 300),
  created_at    timestamptz not null default now(),
  check ((kind = 'new') = (asset_kind is not null)),
  check (kind <> 'problem' or asset_id is not null),
  check ((status in ('done', 'declined')) = (decided_at is not null)),
  check (status <> 'declined' or decision_note is not null)
);
create index asset_requests_waiting_idx on asset_requests (created_at) where status = 'waiting';
create index asset_requests_employee_idx on asset_requests (employee_id, created_at desc);
-- One open problem report per asset at a time.
create unique index asset_requests_problem_key on asset_requests (asset_id)
  where kind = 'problem' and status = 'waiting';
