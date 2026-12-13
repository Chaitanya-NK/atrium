create or replace function auth_create_session(
  p_session_id text,
  p_user_id uuid,
  p_expires_at timestamptz,
  p_ip inet,
  p_user_agent text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into sessions (id, user_id, expires_at, ip, user_agent)
  values (p_session_id, p_user_id, p_expires_at, p_ip, p_user_agent);

  update users
  set failed_logins = 0, locked_until = null, last_login_at = now()
  where id = p_user_id;
end;
$$;