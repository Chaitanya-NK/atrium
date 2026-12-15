-- Accepting an invite. Called before anyone is signed in, so there's no actor: like the reset
-- functions, these decide everything from the token. Only its SHA-256 is ever stored.

-- Is this invite still usable? For the accept page, before anyone types a password.
create or replace function auth_check_invite(p_token_hash text)
returns table (
  name         text,
  email        text,
  title        text,
  department   text,
  location     text,
  manager_name text,
  join_date    text,
  inviter_name text,
  expires_at   timestamptz
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select u.name, u.email, e.title, d.name, l.name, mu.name, e.join_date::text, au.name, t.expires_at
  from auth_tokens t
  join users u          on u.id = t.user_id
  join employees e      on e.user_id = u.id
  join departments d    on d.id = e.department_id
  join locations l      on l.id = e.location_id
  left join employees m on m.id = e.manager_id
  left join users mu    on mu.id = m.user_id
  left join users au    on au.id = t.created_by
  where t.token_hash = p_token_hash
    and t.purpose = 'invite'
    and t.used_at is null
    and t.expires_at > now()
    and u.status = 'invited'
    and e.status <> 'exited';
$$;

-- The checks both ways of accepting share. Locks the token and the user; returns the user.
-- Raises invalid_token if the link is unknown, used, expired, or the person is no longer invited.
create or replace function auth_take_invite(p_token_hash text)
returns users
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_token auth_tokens;
  v_user  users;
begin
  select * into v_token from auth_tokens t
  where t.token_hash = p_token_hash and t.purpose = 'invite'
  for update;
  if not found or v_token.used_at is not null or v_token.expires_at <= now() then
    raise exception 'invalid_token' using errcode = 'AT422';
  end if;

  select * into v_user from users u where u.id = v_token.user_id for update;
  if v_user.status <> 'invited'
     or exists (select 1 from employees e where e.user_id = v_user.id and e.status = 'exited') then
    raise exception 'invalid_token' using errcode = 'AT422';
  end if;

  -- Used: this link and any other live invite for the same person.
  update auth_tokens t set used_at = now() where t.id = v_token.id;
  update auth_tokens t set expires_at = least(t.expires_at, now())
  where t.user_id = v_user.id and t.purpose = 'invite' and t.used_at is null;

  return v_user;
end;
$$;
-- Only for the two functions below: on its own it would burn a link without accepting it.
revoke execute on function auth_take_invite(text) from public, app_exec;

-- Accept with a password: the account becomes active and the caller signs them in.
create or replace function auth_accept_invite(p_token_hash text, p_password_hash text)
returns table (user_id uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_user users := auth_take_invite(p_token_hash);
begin
  update users u
  set status = 'active', password_hash = p_password_hash, failed_logins = 0, locked_until = null
  where u.id = v_user.id;

  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (v_user.id, 'auth.invite_accepted', 'user', v_user.id, '{"method": "password"}'::jsonb);

  return query select v_user.id;
end;
$$;

-- Accept with Google: only the Google account for the invited address, and only one not
-- already linked to someone else. No password is set; they can add one later with a reset.
create or replace function auth_accept_invite_google(
  p_token_hash text,
  p_subject    text,
  p_email      text
)
returns table (user_id uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_user users := auth_take_invite(p_token_hash);
begin
  if lower(btrim(p_email)) <> v_user.email then
    raise exception 'google_email_mismatch' using errcode = 'AT422';
  end if;
  if exists (select 1 from oauth_accounts o
             where o.provider = 'google' and (o.provider_user_id = p_subject or o.user_id = v_user.id)) then
    raise exception 'google_account_taken' using errcode = 'AT422';
  end if;

  insert into oauth_accounts (provider, provider_user_id, user_id)
  values ('google', p_subject, v_user.id);

  update users u set status = 'active' where u.id = v_user.id;

  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (v_user.id, 'auth.invite_accepted', 'user', v_user.id, '{"method": "google"}'::jsonb);

  return query select v_user.id;
end;
$$;
