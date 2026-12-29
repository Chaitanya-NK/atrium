-- 0046: My settings. How Atrium looks and writes dates for each person, on every device they
-- use, and what's needed for the Sign-in tab: when the password last changed, and whether the
-- person turned Google sign-in off (so the next Google sign-in doesn't quietly link it again).

create type theme_mode as enum ('dark', 'light', 'system');

create table user_settings (
  user_id     uuid primary key references users (id) on delete cascade,
  theme       theme_mode not null default 'dark',
  -- 12 or 24-hour clock.
  clock_24h   boolean not null default false,
  -- 0 Sunday, 1 Monday.
  week_start  smallint not null default 1 check (week_start in (0, 1)),
  -- Unlinked in My settings: Google sign-in stays off until they link it again.
  google_off  boolean not null default false,
  updated_at  timestamptz not null default now()
);

alter table users add column password_changed_at timestamptz;
