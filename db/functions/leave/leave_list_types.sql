create or replace function leave_list_types(p_actor_id uuid)
returns table (leave_type_id uuid, name text, color text, is_paid boolean)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  return query
  select lt.id, lt.name, lt.color, lt.is_paid from leave_types lt
  order by lt.yearly_quota desc, lt.name;
end;
$$;