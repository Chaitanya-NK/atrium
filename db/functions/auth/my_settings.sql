-- My settings: look, date and time, and the Sign-in tab. Every function acts on the caller's own
-- account only; the password itself is checked and hashed by the app, never here.

-- When the password changes, by any route (reset, invite, My settings).
create or replace function users_password_changed_trg()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.password_hash is distinct from old.password_hash then
    new.password_changed_at := now();
  end if;
  return new;
end;
$$;
drop trigger if exists users_password_changed on users;
create trigger users_password_changed before update of password_hash on users
  for each row execute function users_password_changed_trg();

create or replace function my_settings_get(p_actor_id uuid)
returns table (theme theme_mode, clock_24h boolean, week_start smallint)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  return query
  select coalesce(s.theme, 'dark'::theme_mode), coalesce(s.clock_24h, false),
         coalesce(s.week_start, 1::smallint)
  from (select 1) one
  left join user_settings s on s.user_id = p_actor_id;
end;
$$;

create or replace function my_settings_save(
  p_actor_id   uuid,
  p_theme      theme_mode,
  p_clock_24h  boolean,
  p_week_start smallint
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform app_require_actor(p_actor_id);
  if p_week_start not in (0, 1) then
    raise exception 'invalid_week_start' using errcode = 'AT422';
  end if;
  insert into user_settings (user_id, theme, clock_24h, week_start)
  values (p_actor_id, p_theme, p_clock_24h, p_week_start)
  on conflict (user_id) do update
  set theme = excluded.theme, clock_24h = excluded.clock_24h,
      week_start = excluded.week_start, updated_at = now();
end;
$$;

-- ---- Sign-in ----

create or replace function my_sign_in(p_actor_id uuid)
returns table (has_password boolean, password_changed_at timestamptz, google boolean, email text)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  return query
  select u.password_hash is not null, u.password_changed_at,
         exists (select 1 from oauth_accounts o where o.user_id = u.id and o.provider = 'google'),
         u.email
  from users u where u.id = p_actor_id;
end;
$$;

-- A new password (already hashed). Optionally signs out every other session.
create or replace function my_password_set(
  p_actor_id      uuid,
  p_password_hash text,
  p_session_id    text,
  p_sign_out      boolean
)
returns table (name text, email text)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  update users u set password_hash = p_password_hash, failed_logins = 0, locked_until = null
  where u.id = p_actor_id;
  if p_sign_out then
    delete from sessions s where s.user_id = p_actor_id and s.id <> p_session_id;
  end if;
  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (p_actor_id, 'auth.password_changed', 'user', p_actor_id,
          jsonb_build_object('signed_out_others', p_sign_out));
  return query select u.name, u.email from users u where u.id = p_actor_id;
end;
$$;

-- Where you're signed in. The key is a short, harmless prefix of the session's id (itself a
-- hash of the cookie), enough to pick one to sign out.
create or replace function my_sessions(p_actor_id uuid, p_session_id text)
returns table (
  key text, user_agent text, ip text, created_at timestamptz, last_seen_at timestamptz,
  current boolean
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  return query
  select left(s.id, 16), s.user_agent, host(s.ip), s.created_at, s.last_seen_at, s.id = p_session_id
  from sessions s
  where s.user_id = p_actor_id and s.expires_at > now()
  order by s.id = p_session_id desc, s.last_seen_at desc;
end;
$$;

-- Signs out one other session (p_key), or every other one (p_key null). Never this one.
create or replace function my_sessions_sign_out(p_actor_id uuid, p_session_id text, p_key text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform app_require_actor(p_actor_id);
  delete from sessions s
  where s.user_id = p_actor_id and s.id <> p_session_id
    and (p_key is null or left(s.id, 16) = p_key);
  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (p_actor_id, 'auth.signed_out_sessions', 'user', p_actor_id,
          jsonb_build_object('all', p_key is null));
end;
$$;

-- Links a Google account from My settings: it must be the work email, and not someone else's.
create or replace function my_google_link(p_actor_id uuid, p_subject text, p_email text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user users;
begin
  perform app_require_actor(p_actor_id);
  select * into v_user from users u where u.id = p_actor_id for update;
  if lower(btrim(p_email)) <> v_user.email then
    raise exception 'google_email_mismatch' using errcode = 'AT422';
  end if;
  if exists (select 1 from oauth_accounts o
             where o.provider = 'google' and o.provider_user_id = p_subject
               and o.user_id <> p_actor_id) then
    raise exception 'google_account_taken' using errcode = 'AT422';
  end if;
  delete from oauth_accounts o where o.provider = 'google' and o.user_id = p_actor_id;
  insert into oauth_accounts (provider, provider_user_id, user_id)
  values ('google', p_subject, p_actor_id);
  insert into user_settings (user_id, google_off) values (p_actor_id, false)
  on conflict (user_id) do update set google_off = false, updated_at = now();
  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (p_actor_id, 'auth.google_linked', 'user', p_actor_id, '{}'::jsonb);
end;
$$;

-- Unlinks Google. Only with a password to fall back on, or they couldn't sign in at all.
create or replace function my_google_unlink(p_actor_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform app_require_actor(p_actor_id);
  if (select u.password_hash from users u where u.id = p_actor_id) is null then
    raise exception 'needs_password' using errcode = 'AT422';
  end if;
  delete from oauth_accounts o where o.provider = 'google' and o.user_id = p_actor_id;
  insert into user_settings (user_id, google_off) values (p_actor_id, true)
  on conflict (user_id) do update set google_off = true, updated_at = now();
  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (p_actor_id, 'auth.google_unlinked', 'user', p_actor_id, '{}'::jsonb);
end;
$$;

-- The bell's copy when Google sign-in is linked or unlinked (and an email: it's security).
create or replace function notify_google_trg()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  -- Joining with Google (no password yet) isn't news; a gone account gets nothing.
  if not exists (select 1 from users u
                 where u.id = coalesce(new.user_id, old.user_id) and u.password_hash is not null) then
    return null;
  end if;
  if tg_op = 'INSERT' then
    perform notify(new.user_id, 'security', 'security.google_linked', '', 'Google sign-in',
      ' was linked to your account. If that wasn''t you, tell IT straight away.',
      '/settings', null, false, true);
  elsif not exists (select 1 from oauth_accounts o where o.user_id = old.user_id) then
    perform notify(old.user_id, 'security', 'security.google_unlinked', '', 'Google sign-in',
      ' was turned off for your account.', '/settings', null, false, true);
  end if;
  return null;
end;
$$;
drop trigger if exists notify_google on oauth_accounts;
create trigger notify_google after insert or delete on oauth_accounts
  for each row execute function notify_google_trg();
