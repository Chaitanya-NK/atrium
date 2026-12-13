create or replace function auth_get_login(p_email text)
returns table (user_id uuid, password_hash text, status user_status, locked_until timestamptz)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select u.id, u.password_hash, u.status, u.locked_until
  from users u
  where u.email = lower(p_email);
$$;