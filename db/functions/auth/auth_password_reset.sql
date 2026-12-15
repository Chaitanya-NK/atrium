-- Password reset. Called before anyone is signed in, so there's no actor: like auth_get_login,
-- these functions decide everything from the token or email they're given.
-- Only the SHA-256 of a token is ever stored; the token itself exists only in the email.

-- Start a reset for this email. Returns the person to email, or no row when there's nobody to
-- email: unknown address, account not active, or too many requests this hour. The caller treats
-- all of those the same, so the response never reveals whether an account exists.
create or replace function auth_request_password_reset(
  p_email          text,
  p_token_hash     text,
  p_ttl_minutes    integer,
  p_max_per_hour   integer
)
returns table (user_id uuid, name text, email text, expires_at timestamptz)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_user    users;
  v_expires timestamptz := now() + make_interval(mins => p_ttl_minutes);
begin
  select * into v_user from users u where u.email = lower(btrim(p_email)) for update;
  if not found or v_user.status <> 'active' then
    return;
  end if;

  if (select count(*) from auth_tokens t
      where t.user_id = v_user.id and t.purpose = 'password_reset'
        and t.created_at > now() - interval '1 hour') >= p_max_per_hour then
    return;
  end if;

  -- Only the newest link works: retire any earlier ones still live.
  update auth_tokens t set expires_at = least(t.expires_at, now())
  where t.user_id = v_user.id and t.purpose = 'password_reset' and t.used_at is null;

  insert into auth_tokens (user_id, purpose, token_hash, expires_at)
  values (v_user.id, 'password_reset', p_token_hash, v_expires);

  return query select v_user.id, v_user.name, v_user.email, v_expires;
end;
$$;

-- Is this reset link still usable? For the reset page, before anyone types a password.
create or replace function auth_check_password_reset(p_token_hash text)
returns table (email text, expires_at timestamptz)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select u.email, t.expires_at
  from auth_tokens t
  join users u on u.id = t.user_id
  where t.token_hash = p_token_hash
    and t.purpose = 'password_reset'
    and t.used_at is null
    and t.expires_at > now()
    and u.status = 'active';
$$;

-- Use the link: set the new password, burn the link, sign out everywhere.
-- Raises invalid_token if the link is unknown, used, expired or the account isn't active.
create or replace function auth_reset_password(p_token_hash text, p_password_hash text)
returns table (user_id uuid, name text, email text)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_token auth_tokens;
  v_user  users;
begin
  select * into v_token from auth_tokens t
  where t.token_hash = p_token_hash and t.purpose = 'password_reset'
  for update;

  if not found or v_token.used_at is not null or v_token.expires_at <= now() then
    raise exception 'invalid_token' using errcode = 'AT422';
  end if;

  select * into v_user from users u where u.id = v_token.user_id for update;
  if v_user.status <> 'active' then
    raise exception 'invalid_token' using errcode = 'AT422';
  end if;

  update users u
  set password_hash = p_password_hash, failed_logins = 0, locked_until = null
  where u.id = v_user.id;

  -- This link is used; any other live link for the same person dies with it.
  update auth_tokens t set used_at = now() where t.id = v_token.id;
  update auth_tokens t set expires_at = least(t.expires_at, now())
  where t.user_id = v_user.id and t.purpose = 'password_reset' and t.used_at is null;

  -- Whoever knew the old password is signed out, wherever they were.
  delete from sessions s where s.user_id = v_user.id;

  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (v_user.id, 'auth.password_reset', 'user', v_user.id, '{}'::jsonb);

  return query select v_user.id, v_user.name, v_user.email;
end;
$$;
