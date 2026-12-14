create or replace function upload_create(p_actor_id uuid, p_storage_key text, p_content_type text)
returns table (id uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me uuid := app_actor_employee(p_actor_id);
  v_id uuid;
begin
  perform app_require_actor(p_actor_id);

  -- Stop one account from filling the bucket with files it never posts.
  if (select count(*) from uploads
      where owner_id = v_me and status = 'pending' and created_at > now() - interval '1 day') >= 50 then
    raise exception 'too_many_pending' using errcode = 'AT422';
  end if;

  insert into uploads (owner_id, storage_key, content_type)
  values (v_me, p_storage_key, p_content_type)
  returning id into v_id;

  return query select v_id;
end;
$$;