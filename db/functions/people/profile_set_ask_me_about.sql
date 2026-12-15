-- Replace my "Ask me about" topics. Trims, drops blanks, removes case-insensitive duplicates
-- (first spelling wins) and keeps the order given.
create or replace function profile_set_ask_me_about(p_actor_id uuid, p_topics jsonb)
returns table(ask_me_about text[])
language plpgsql security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me     uuid := app_actor_employee(p_actor_id);
  v_topics text[];
  v_old    text[];
begin
  perform app_require_actor(p_actor_id);

  if jsonb_typeof(p_topics) is distinct from 'array'
     or exists (select 1 from jsonb_array_elements(p_topics) as t(value)
                where jsonb_typeof(t.value) <> 'string') then
    raise exception 'invalid_topics' using errcode = 'AT422';
  end if;

  select coalesce(array_agg(x.topic order by x.pos), '{}') into v_topics
  from (
    select distinct on (lower(btrim(t.value))) btrim(t.value) as topic, t.pos
    from jsonb_array_elements_text(p_topics) with ordinality as t(value, pos)
    where btrim(t.value) <> ''
    order by lower(btrim(t.value)), t.pos
  ) x;

  if cardinality(v_topics) > 8 then
    raise exception 'too_many_topics' using errcode = 'AT422';
  end if;
  if exists (select 1 from unnest(v_topics) as t(topic) where char_length(t.topic) > 30) then
    raise exception 'topic_too_long' using errcode = 'AT422';
  end if;

  insert into employee_profiles (employee_id) values (v_me) on conflict (employee_id) do nothing;
  select p.ask_me_about into v_old from employee_profiles p where p.employee_id = v_me for update;

  update employee_profiles p set ask_me_about = v_topics where p.employee_id = v_me;

  if v_old is distinct from v_topics then
    insert into audit_log (actor_id, action, entity, entity_id, details)
    values (p_actor_id, 'profile.updated', 'employee', v_me,
            jsonb_build_object('section', 'about', 'fields', jsonb_build_array('ask_me_about')));
  end if;

  return query select v_topics;
end;
$$;