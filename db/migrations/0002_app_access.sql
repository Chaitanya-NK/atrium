-- A group role that holds the app's permissions. It cannot log in by itself.
do $$
begin
  if not exists (select from pg_roles where rolname = 'app_exec') then
    create role app_exec nologin;
  end if;
end $$;

-- Postgres lets everyone (PUBLIC) execute new functions by default. Turn that off...
revoke execute on all functions in schema public from public;
alter default privileges in schema public revoke execute on functions from public;

-- ...and let only app_exec execute them. No table rights are granted to anyone.
grant usage on schema public to app_exec;
grant execute on all functions in schema public to app_exec;
alter default privileges in schema public grant execute on functions to app_exec;