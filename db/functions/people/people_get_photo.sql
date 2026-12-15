create or replace function people_get_photo(p_actor_id uuid, p_employee_id uuid)
returns table(storage_key text, photo_version integer)
language plpgsql stable security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);

  return query
  select u.storage_key, p.photo_version
  from employee_profiles p
  join employees e on e.id = p.employee_id
  join uploads u on u.id = p.photo_upload_id
  where p.employee_id = p_employee_id and e.archived_at is null;
end;
$$;