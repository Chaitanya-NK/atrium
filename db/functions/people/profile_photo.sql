-- Attach a just-uploaded image as my photo. Returns the previous photo's key so the server
-- can delete it from S3 (same pattern as moment_delete).
create or replace function profile_set_photo(p_actor_id uuid, p_upload_id uuid)
returns table(old_storage_key text, photo_version integer)
language plpgsql security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me      uuid := app_actor_employee(p_actor_id);
  v_upload  uploads;
  v_old_id  uuid;
  v_old_key text;
  v_version integer;
begin
  perform app_require_actor(p_actor_id);

  select * into v_upload from uploads where id = p_upload_id for update;
  if not found or v_upload.owner_id <> v_me or v_upload.status <> 'pending' then
    raise exception 'invalid_upload' using errcode = 'AT422';
  end if;
  if v_upload.storage_key not like 'avatars/%' or v_upload.content_type not like 'image/%' then
    raise exception 'not_a_photo' using errcode = 'AT422';
  end if;

  insert into employee_profiles (employee_id) values (v_me) on conflict (employee_id) do nothing;
  select p.photo_upload_id into v_old_id from employee_profiles p where p.employee_id = v_me for update;

  update uploads set status = 'attached' where id = p_upload_id;

  update employee_profiles p
     set photo_upload_id = p_upload_id, photo_version = p.photo_version + 1
   where p.employee_id = v_me
  returning p.photo_version into v_version;

  if v_old_id is not null then
    delete from uploads where id = v_old_id returning storage_key into v_old_key;
  end if;

  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (p_actor_id, 'profile.photo_updated', 'employee', v_me, '{}'::jsonb);

  return query select v_old_key, v_version;
end;
$$;

-- Remove my photo. Zero rows back = there was nothing to remove.
create or replace function profile_clear_photo(p_actor_id uuid)
returns table(old_storage_key text)
language plpgsql security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me      uuid := app_actor_employee(p_actor_id);
  v_old_id  uuid;
  v_old_key text;
begin
  perform app_require_actor(p_actor_id);

  select p.photo_upload_id into v_old_id from employee_profiles p where p.employee_id = v_me for update;
  if v_old_id is null then
    return;
  end if;

  update employee_profiles p
     set photo_upload_id = null, photo_version = p.photo_version + 1
   where p.employee_id = v_me;

  delete from uploads where id = v_old_id returning storage_key into v_old_key;

  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (p_actor_id, 'profile.photo_removed', 'employee', v_me, '{}'::jsonb);

  return query select v_old_key;
end;
$$;