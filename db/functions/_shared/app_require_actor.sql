create or replace function app_require_actor(p_actor_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if p_actor_id is null
     or not exists (select 1 from users where id = p_actor_id and status = 'active') then
    raise exception 'Not signed in' using errcode = 'AT401';
  end if;
end;
$$;