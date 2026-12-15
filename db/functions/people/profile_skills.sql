-- Replaces my whole skill list. p_skills: [{"name": "React", "level": 4}, …]
create or replace function profile_set_skills(p_actor_id uuid, p_skills jsonb)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_me     uuid := app_actor_employee(p_actor_id);
  v_before text[];
  v_after  text[];
begin
  perform app_require_actor(p_actor_id);

  if jsonb_typeof(p_skills) is distinct from 'array' then
    raise exception 'invalid_skill' using errcode = 'AT422';
  end if;
  if jsonb_array_length(p_skills) > 40 then
    raise exception 'too_many_skills' using errcode = 'AT422';
  end if;
  if exists (select 1 from jsonb_to_recordset(p_skills) as s(name text, level int)
             where s.name is null or char_length(btrim(s.name)) not between 1 and 40
                or s.level is null or s.level not between 1 and 4) then
    raise exception 'invalid_skill' using errcode = 'AT422';
  end if;
  if (select count(*) <> count(distinct lower(btrim(s.name)))
      from jsonb_to_recordset(p_skills) as s(name text, level int)) then
    raise exception 'duplicate_skill' using errcode = 'AT422';
  end if;

  v_before := array(select k.name || ':' || es.level
                    from employee_skills es join skills k on k.id = es.skill_id
                    where es.employee_id = v_me order by 1);

  -- New names join the shared catalogue; existing ones (any capitalisation) are reused.
  insert into skills (name, created_by)
  select btrim(s.name), v_me from jsonb_to_recordset(p_skills) as s(name text, level int)
  on conflict ((lower(name))) do nothing;

  delete from employee_skills where employee_id = v_me;
  insert into employee_skills (employee_id, skill_id, level)
  select v_me, k.id, s.level
  from jsonb_to_recordset(p_skills) as s(name text, level int)
  join skills k on lower(k.name) = lower(btrim(s.name));

  v_after := array(select k.name || ':' || es.level
                   from employee_skills es join skills k on k.id = es.skill_id
                   where es.employee_id = v_me order by 1);

  if v_before is distinct from v_after then
    insert into audit_log (actor_id, action, entity, entity_id, details)
    values (p_actor_id, 'skills.updated', 'employee', v_me, jsonb_build_object(
      'added',   to_jsonb(array(select unnest(v_after)  except select unnest(v_before))),
      'removed', to_jsonb(array(select unnest(v_before) except select unnest(v_after)))));
  end if;
end;
$$;

-- Autocomplete for the skills picker: matching catalogue skills, most-used first.
create or replace function skills_search(p_actor_id uuid, p_query text)
returns table (name text, holders int)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_query text := nullif(btrim(p_query), '');
begin
  perform app_require_actor(p_actor_id);

  return query
  select k.name, (select count(*)::int from employee_skills es where es.skill_id = k.id) as holders
  from skills k
  where v_query is null or k.name ilike '%' || v_query || '%'
  order by holders desc, k.name
  limit 20;
end;
$$;