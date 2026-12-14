drop function if exists moment_list_feed(uuid, text, text, timestamptz, uuid, int);

create or replace function moment_list_feed(
  p_actor_id  uuid,
  p_filter    text,
  p_topic     text,
  p_moment_id uuid,
  p_before    timestamptz,
  p_before_id uuid,
  p_limit     int
)
returns table (
  id uuid, kind text,
  author_employee_id uuid, author_name text, author_title text,
  department_name text, location_name text,
  body text, created_at text,
  like_count int, liked_by_me boolean, liked_by text[], is_mine boolean,
  comment_count int,
  image_keys text[], topics text[], tagged jsonb,
  kudos_to_id uuid, kudos_to_name text, kudos_value text
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me   uuid := app_actor_employee(p_actor_id);
  v_dept uuid;
begin
  perform app_require_actor(p_actor_id);

  if p_filter is null or p_filter not in ('everyone', 'my_teams', 'kudos', 'announcements') then
    raise exception 'invalid_filter' using errcode = 'AT422';
  end if;
  select department_id into v_dept from employees where id = v_me;

  return query
  select
    m.id, m.kind::text,
    e.id, u.name, e.title,
    d.name, loc.name,
    m.body,
    to_char(m.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
    (select count(*)::int from moment_likes l where l.moment_id = m.id),
    exists (select 1 from moment_likes l where l.moment_id = m.id and l.employee_id = v_me),
    coalesce((select array_agg(x.name) from (
                select lu.name
                from moment_likes l
                join employees le on le.id = l.employee_id
                join users lu     on lu.id = le.user_id
                where l.moment_id = m.id and l.employee_id <> v_me
                order by l.created_at desc
                limit 2
              ) x), '{}'),
    m.author_id = v_me,
    (select count(*)::int from moment_comments c where c.moment_id = m.id),
    coalesce((select array_agg(up.storage_key order by mi.position)
              from moment_images mi join uploads up on up.id = mi.upload_id
              where mi.moment_id = m.id), '{}'),
    coalesce((select array_agg(t.topic order by t.topic)
              from moment_topics t where t.moment_id = m.id), '{}'),
    coalesce((select jsonb_agg(jsonb_build_object('id', te.id, 'name', tu.name) order by tu.name)
              from moment_tags mt
              join employees te on te.id = mt.employee_id
              join users tu     on tu.id = te.user_id
              where mt.moment_id = m.id), '[]'::jsonb),
    m.kudos_to, ku.name, cv.name
  from moments m
  join employees e     on e.id = m.author_id
  join users u         on u.id = e.user_id
  join departments d   on d.id = e.department_id
  join locations loc   on loc.id = e.location_id
  left join employees ke      on ke.id = m.kudos_to
  left join users ku          on ku.id = ke.user_id
  left join company_values cv on cv.key = m.kudos_value
  where (p_moment_id is null or m.id = p_moment_id)
    and (p_before is null or (m.created_at, m.id) < (p_before, p_before_id))
    and case p_filter
          when 'my_teams'      then e.department_id = v_dept
          when 'kudos'         then m.kind = 'kudos'
          when 'announcements' then m.kind = 'announcement'
          else true
        end
    and (p_topic is null
         or exists (select 1 from moment_topics t where t.moment_id = m.id and t.topic = lower(p_topic)))
  order by m.created_at desc, m.id desc
  limit least(greatest(p_limit, 1), 51);
end;
$$;