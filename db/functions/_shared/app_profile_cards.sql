-- Small JSON shapes reused by profile functions. Internal: called only from other functions.

create or replace function app_person_card(p_employee_id uuid)
returns jsonb
language sql stable security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'id', e.id,
    'name', u.name,
    'title', e.title,
    'photo_version', case when p.photo_upload_id is not null then p.photo_version end)
  from employees e
  join users u on u.id = e.user_id
  left join employee_profiles p on p.employee_id = e.id
  where e.id = p_employee_id
$$;

create or replace function app_moment_summary(p_moment_id uuid, p_slot text)
returns jsonb
language sql stable security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'slot', p_slot,
    'id', m.id,
    'kind', m.kind,
    'body', left(m.body, 280),
    'created_at', to_char(m.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
    'author', app_person_card(m.author_id),
    'kudos_to', case when m.kudos_to is not null then app_person_card(m.kudos_to) end,
    'kudos_value', m.kudos_value,
    'kudos_value_name', v.name,
    'image_count', (select count(*) from moment_images i where i.moment_id = m.id),
    'like_count', (select count(*) from moment_likes l where l.moment_id = m.id),
    'comment_count', (select count(*) from moment_comments c where c.moment_id = m.id))
  from moments m
  left join company_values v on v.key = m.kudos_value
  where m.id = p_moment_id
$$;

revoke execute on function app_person_card(uuid) from public;
revoke execute on function app_moment_summary(uuid, text) from public;