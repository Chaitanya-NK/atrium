-- Sign in with Google. No self-signup: Google only gets you into an account that already
-- exists in Atrium. Called before anyone is signed in, so there's no actor.
--
-- The first time, the Google account is matched by email and linked (oauth_accounts).
-- After that it's matched by Google's own id (the token's "sub"), which never changes,
-- so sign-in keeps working even if the address changes at Google.
--
-- Returns no row when there's no Atrium account for this person.
-- Raises google_account_mismatch when the account is already linked to a different Google
-- account: a reused or recycled address must not quietly take over someone's login.
create or replace function auth_google_login(p_subject text, p_email text)
returns table (user_id uuid, status user_status, linked boolean)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_user users;
begin
  -- Seen before: Google's id decides, whatever the email says now.
  select u.* into v_user
  from oauth_accounts o join users u on u.id = o.user_id
  where o.provider = 'google' and o.provider_user_id = p_subject;
  if found then
    return query select v_user.id, v_user.status, false;
    return;
  end if;

  -- First time: find the account by email.
  select * into v_user from users u where u.email = lower(btrim(p_email)) for update;
  if not found then
    return;
  end if;

  if exists (select 1 from oauth_accounts o where o.provider = 'google' and o.user_id = v_user.id) then
    raise exception 'google_account_mismatch' using errcode = 'AT422';
  end if;

  -- They turned Google sign-in off in My settings: only linking it there turns it back on.
  if exists (select 1 from user_settings s where s.user_id = v_user.id and s.google_off) then
    raise exception 'google_off' using errcode = 'AT422';
  end if;

  -- Only active accounts get linked; the caller turns any other status into "disabled".
  if v_user.status = 'active' then
    insert into oauth_accounts (provider, provider_user_id, user_id)
    values ('google', p_subject, v_user.id);

    insert into audit_log (actor_id, action, entity, entity_id, details)
    values (v_user.id, 'auth.google_linked', 'user', v_user.id, '{}'::jsonb);
  end if;

  return query select v_user.id, v_user.status, v_user.status = 'active';
end;
$$;
