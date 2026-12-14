create or replace function holiday_list_upcoming(p_actor_id uuid, p_from date, p_limit int)
returns table (date text, name text, is_optional boolean)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);

  return query
  select h.date::text, h.name, h.is_optional
  from holidays h
  where h.date >= p_from
    and (h.location_id is null
         or h.location_id = (select location_id from employees where user_id = p_actor_id))
  order by h.date
  limit p_limit;
end;
$$;