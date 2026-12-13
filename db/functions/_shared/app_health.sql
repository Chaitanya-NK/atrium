create or replace function app_health()
returns table (database_time timestamptz, postgres_version text)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select now(), current_setting('server_version');
$$;