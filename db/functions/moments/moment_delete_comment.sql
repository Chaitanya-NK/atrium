create or replace function moment_delete_comment(p_actor_id uuid, p_comment_id uuid)
returns void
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

  select author_id into v_author from moment_comments where id = p_comment_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  if v_author <> v_me then
    raise exception 'forbidden' using errcode = 'AT403';
  end if;

  delete from moment_comments where id = p_comment_id;
end;
$$;