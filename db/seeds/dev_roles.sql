do $$
begin
  if not exists (select from pg_roles where rolname = 'atrium_app') then
    create role atrium_app login password 'atrium_app';
  end if;
end $$;

grant app_exec to atrium_app;