drop function if exists moment_delete(uuid, uuid);

create or replace function moment_delete(p_actor_id uuid, p_moment_id uuid)
returns table (storage_key text)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me     uuid := app_actor_employee(p_actor_id);
  v_author uuid;
begin
  perform app_require_actor(p_actor_id);

  select author_id into v_author from moments where id = p_moment_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  if v_author <> v_me then
    raise exception 'forbidden' using errcode = 'AT403';
  end if;

  -- Remove the upload rows and hand their keys back, so the app can delete the files.
  return query
  with removed as (
    delete from uploads up
    where up.id in (select mi.upload_id from moment_images mi where mi.moment_id = p_moment_id)
    returning up.storage_key
  )
  select r.storage_key from removed r;

  delete from moments where id = p_moment_id;
end;
$$;