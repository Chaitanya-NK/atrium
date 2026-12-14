create or replace function moment_list_values(p_actor_id uuid)
returns table (key text, name text)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  return query select v.key, v.name from company_values v order by v.sort;
end;
$$;