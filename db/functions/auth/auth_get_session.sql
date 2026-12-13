create or replace function auth_get_session(p_session_id text)
returns table (session_id text, user_id uuid, expires_at timestamptz, email text, name text)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select s.id, s.user_id, s.expires_at, u.email, u.name
  from sessions s
  join users u on u.id = s.user_id
  where s.id = p_session_id
    and s.expires_at > now()
    and u.status = 'active';
$$;