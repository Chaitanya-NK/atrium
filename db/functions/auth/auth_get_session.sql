drop function if exists auth_get_session(text);

create function auth_get_session(p_session_id text)
returns table (
  session_id text,
  user_id uuid,
  expires_at timestamptz,
  email text,
  name text,
  roles text[]
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select s.id, s.user_id, s.expires_at, u.email, u.name,
         array(
           select r.key::text
           from user_roles ur
           join roles r on r.id = ur.role_id
           where ur.user_id = u.id
           order by r.key
         )
  from sessions s
  join users u on u.id = s.user_id
  where s.id = p_session_id
    and s.expires_at > now()
    and u.status = 'active';
$$;