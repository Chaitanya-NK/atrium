create or replace function moment_toggle_like(p_actor_id uuid, p_moment_id uuid)
returns table (liked boolean, like_count int)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me    uuid := app_actor_employee(p_actor_id);
  v_liked boolean;
begin
  perform app_require_actor(p_actor_id);

  if not exists (select 1 from moments where id = p_moment_id) then
    raise exception 'not_found' using errcode = 'AT422';
  end if;

  delete from moment_likes where moment_id = p_moment_id and employee_id = v_me;
  if found then
    v_liked := false;
  else
    insert into moment_likes (moment_id, employee_id) values (p_moment_id, v_me)
    on conflict do nothing;
    v_liked := true;
  end if;

  return query
  select v_liked, (select count(*)::int from moment_likes where moment_id = p_moment_id);
end;
$$;