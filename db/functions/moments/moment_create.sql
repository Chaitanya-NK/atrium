create or replace function moment_create(p_actor_id uuid, p_body text)
returns table (id uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me   uuid := app_actor_employee(p_actor_id);
  v_body text := btrim(p_body);
  v_id   uuid;
begin
  perform app_require_actor(p_actor_id);

  if v_body is null or v_body = '' then
    raise exception 'empty_body' using errcode = 'AT422';
  end if;
  if char_length(v_body) > 2000 then
    raise exception 'too_long' using errcode = 'AT422';
  end if;

  insert into moments (author_id, body) values (v_me, v_body) returning id into v_id;
  return query select v_id;
end;
$$;