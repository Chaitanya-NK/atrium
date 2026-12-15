-- Everything on a profile page apart from the HR facts (people_get_profile has those).
-- The phone is only returned to its owner, or to colleagues when the owner shares it.
create or replace function people_get_profile_details(p_actor_id uuid, p_employee_id uuid)
returns table (
  is_me boolean,
  preferred_name text, pronouns text, bio text,
  phone text, share_phone boolean,
  chat_app text, chat_handle text, meeting_url text,
  home_city text, desk text, office_time_zone text,
  linkedin_url text, github_url text, x_url text, website_url text,
  about_md text, responsibilities_md text, projects_md text,
  skills jsonb,
  ask_me_about text[],
  photo_version integer,      -- null when there's no photo
  birthday text,              -- 'MM-DD': day and month only, the year stays private
  updated_at text
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me uuid := app_actor_employee(p_actor_id);
begin
  perform app_require_actor(p_actor_id);

  return query
  select
    e.id = v_me,
    p.preferred_name, p.pronouns, p.bio,
    case when e.id = v_me or p.share_phone then p.phone end,
    case when e.id = v_me then coalesce(p.share_phone, false) end,
    p.chat_app::text, p.chat_handle, p.meeting_url,
    p.home_city, p.desk, l.time_zone,
    p.linkedin_url, p.github_url, p.x_url, p.website_url,
    p.about_md, p.responsibilities_md, p.projects_md,
    coalesce((select jsonb_agg(jsonb_build_object('name', k.name, 'level', es.level)
                               order by es.level desc, k.name)
              from employee_skills es join skills k on k.id = es.skill_id
              where es.employee_id = e.id), '[]'::jsonb),
    coalesce(p.ask_me_about, '{}'),
    case when p.photo_upload_id is not null then p.photo_version end,
    to_char(e.birth_date, 'MM-DD'),
    to_char(p.updated_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')
  from employees e
  join locations l on l.id = e.location_id
  left join employee_profiles p on p.employee_id = e.id
  where e.id = p_employee_id and e.archived_at is null;
end;
$$;

-- Who changed what on a profile, and when. Field names only, never values.
create or replace function people_list_profile_history(p_actor_id uuid, p_employee_id uuid)
returns table (id bigint, action text, details jsonb, actor_name text, created_at text)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);

  return query
  select a.id, a.action, a.details, u.name,
         to_char(a.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')
  from audit_log a
  left join users u on u.id = a.actor_id
  where a.entity = 'employee' and a.entity_id = p_employee_id
    and a.action in ('profile.updated', 'skills.updated',
                     'profile.photo_updated', 'profile.photo_removed')
  order by a.created_at desc
  limit 30;
end;
$$;