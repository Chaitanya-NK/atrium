create or replace function celebration_toggle_wish(
  p_actor_id uuid, p_celebrant_id uuid, p_kind text, p_today date
)
returns table (wished boolean, wish_count int)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me     uuid     := app_actor_employee(p_actor_id);
  v_year   smallint := extract(year from p_today);
  v_kind   celebration_kind;
  v_wished boolean;
begin
  perform app_require_actor(p_actor_id);

  if p_kind is null or p_kind not in ('birthday', 'anniversary', 'new_joiner') then
    raise exception 'invalid_kind' using errcode = 'AT422';
  end if;
  v_kind := p_kind::celebration_kind;

  if p_celebrant_id = v_me then
    raise exception 'own_celebration' using errcode = 'AT422';
  end if;

  -- Only today's celebrations can be wished: reuse the exact same rules as the rail.
  if not exists (select 1 from moment_list_celebrations(p_actor_id, p_today) c
                 where c.employee_id = p_celebrant_id and c.kind = p_kind) then
    raise exception 'not_celebrating' using errcode = 'AT422';
  end if;

  delete from celebration_wishes
  where celebrant_id = p_celebrant_id and kind = v_kind and year = v_year and wisher_id = v_me;

  if found then
    v_wished := false;
  else
    insert into celebration_wishes (celebrant_id, kind, year, wisher_id)
    values (p_celebrant_id, v_kind, v_year, v_me)
    on conflict do nothing;
    v_wished := true;
  end if;

  return query
  select v_wished,
         (select count(*)::int from celebration_wishes w
          where w.celebrant_id = p_celebrant_id and w.kind = v_kind and w.year = v_year);
end;
$$;