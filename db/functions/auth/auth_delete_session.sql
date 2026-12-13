create or replace function auth_delete_session(p_session_id text)
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  delete from sessions where id = p_session_id;
$$;