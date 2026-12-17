drop function if exists moment_create(uuid, text, uuid[]);

create or replace function moment_create(
  p_actor_id    uuid,
  p_kind        text,
  p_body        text,
  p_upload_ids  uuid[],
  p_tagged_ids  uuid[],
  p_kudos_to    uuid,
  p_kudos_value text
)
returns table (id uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me   uuid   := app_actor_employee(p_actor_id);
  v_body text   := coalesce(btrim(p_body), '');
  v_ids  uuid[] := coalesce(p_upload_ids, '{}');
  v_tags uuid[] := coalesce(p_tagged_ids, '{}');
  v_kind moment_kind;
  v_id   uuid;
begin
  perform app_require_actor(p_actor_id);

  if p_kind is null or p_kind not in ('post', 'kudos', 'announcement') then
    raise exception 'invalid_kind' using errcode = 'AT422';
  end if;
  v_kind := p_kind::moment_kind;

  if v_kind = 'announcement' then
    perform app_require_scope_all(p_actor_id, 'moment.announcement.create');
  end if;

  if v_kind = 'kudos' then
    if p_kudos_to is null or p_kudos_to = v_me
       or not exists (select 1 from employees
                      where id = p_kudos_to and status in ('active', 'notice_period')
                        and archived_at is null) then
      raise exception 'invalid_kudos_recipient' using errcode = 'AT422';
    end if;
    if not exists (select 1 from company_values where key = p_kudos_value) then
      raise exception 'invalid_kudos_value' using errcode = 'AT422';
    end if;
    if v_body = '' then
      raise exception 'empty_body' using errcode = 'AT422'; -- kudos needs a reason
    end if;
  end if;

  if cardinality(v_ids) > 4 then
    raise exception 'too_many_images' using errcode = 'AT422';
  end if;
  if v_body = '' and cardinality(v_ids) = 0 then
    raise exception 'empty_body' using errcode = 'AT422';
  end if;
  if char_length(v_body) > 2000 then
    raise exception 'too_long' using errcode = 'AT422';
  end if;

  if cardinality(v_tags) > 10 then
    raise exception 'too_many_tags' using errcode = 'AT422';
  end if;
  if (select count(*) from employees
      where id = any(v_tags) and id <> v_me and status in ('active', 'notice_period')
        and archived_at is null)
     <> cardinality(v_tags) then
    raise exception 'invalid_tag' using errcode = 'AT422';
  end if;

  if (select count(*) from (
        select 1 from uploads u
        where u.id = any(v_ids) and u.owner_id = v_me and u.status = 'pending'
        for update
      ) mine) <> cardinality(v_ids) then
    raise exception 'invalid_upload' using errcode = 'AT422';
  end if;

  insert into moments (author_id, kind, body, kudos_to, kudos_value)
  values (
    v_me, v_kind, v_body,
    case when v_kind = 'kudos' then p_kudos_to end,
    case when v_kind = 'kudos' then p_kudos_value end
  )
  returning id into v_id;

  insert into moment_images (moment_id, upload_id, position)
  select v_id, x.upload_id, x.ord
  from unnest(v_ids) with ordinality as x(upload_id, ord);
  update uploads set status = 'attached' where id = any(v_ids);

  insert into moment_tags (moment_id, employee_id)
  select v_id, t from unnest(v_tags) as t;

  insert into moment_topics (moment_id, topic)
  select v_id, x.topic from moment_extract_topics(v_body) as x;

  return query select v_id;
end;
$$;