create or replace function moment_add_comment(p_actor_id uuid, p_moment_id uuid, p_body text)
returns table (id uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me   uuid := app_actor_employee(p_actor_id);
  v_body text := coalesce(btrim(p_body), '');
  v_id   uuid;
begin
  perform app_require_actor(p_actor_id);

  if not exists (select 1 from moments where id = p_moment_id) then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  if v_body = '' then
    raise exception 'empty_comment' using errcode = 'AT422';
  end if;
  if char_length(v_body) > 1000 then
    raise exception 'too_long' using errcode = 'AT422';
  end if;

  insert into moment_comments (moment_id, author_id, body)
  values (p_moment_id, v_me, v_body)
  returning id into v_id;

  return query select v_id;
end;
$$;