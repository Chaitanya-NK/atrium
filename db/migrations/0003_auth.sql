create type role_key as enum ('employee', 'manager', 'hr', 'it', 'finance', 'ceo', 'admin');
create type permission_scope as enum ('own', 'team', 'department', 'all');
create type auth_token_purpose as enum ('invite', 'password_reset', 'email_verify');

-- Who can do what ------------------------------------------------------------
create table roles (
  id          uuid primary key default gen_random_uuid(),
  key         role_key not null unique,
  name        text not null,
  created_at  timestamptz not null default now()
);

create table permissions (
  id           uuid primary key default gen_random_uuid(),
  key          text not null unique,          -- e.g. 'leave.approve'
  description  text not null
);

create table role_permissions (
  role_id        uuid not null references roles (id) on delete cascade,
  permission_id  uuid not null references permissions (id) on delete cascade,
  scope          permission_scope not null,
  primary key (role_id, permission_id)
);

create table user_roles (
  user_id    uuid not null references users (id) on delete cascade,
  role_id    uuid not null references roles (id),
  scope_ref  uuid,                            -- optional: limits the role to one department
  primary key (user_id, role_id)
);

-- Signing in ------------------------------------------------------------------
create table sessions (
  id            text primary key,             -- SHA-256 of the cookie token, never the token itself
  user_id       uuid not null references users (id) on delete cascade,
  expires_at    timestamptz not null,
  last_seen_at  timestamptz not null default now(),
  ip            inet,
  user_agent    text,
  created_at    timestamptz not null default now()
);
create index sessions_user_idx on sessions (user_id);

create table auth_tokens (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references users (id) on delete cascade,
  purpose     auth_token_purpose not null,
  token_hash  text not null unique,
  expires_at  timestamptz not null,
  used_at     timestamptz,
  created_at  timestamptz not null default now()
);

create table mfa_factors (
  user_id          uuid primary key references users (id) on delete cascade,
  totp_secret_enc  text not null,             -- encrypted, never plain
  recovery_hashes  text[] not null default '{}',
  enabled_at       timestamptz,
  created_at       timestamptz not null default now()
);

create table oauth_accounts (
  provider          text not null,            -- 'google'
  provider_user_id  text not null,
  user_id           uuid not null references users (id) on delete cascade,
  created_at        timestamptz not null default now(),
  primary key (provider, provider_user_id)
);

-- Reference data: the seven roles always exist.
insert into roles (key, name) values
  ('employee', 'Employee'), ('manager', 'Manager'), ('hr', 'HR'), ('it', 'IT'),
  ('finance', 'Finance'), ('ceo', 'CEO'), ('admin', 'Super admin');