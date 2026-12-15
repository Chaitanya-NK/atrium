-- Saves one card of the profile. p_data holds only that card's fields, e.g.
--   section 'links'  →  {"linkedin_url": "https://…", "github_url": ""}
create or replace function profile_update_section(p_actor_id uuid, p_section text, p_data jsonb)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_me         uuid := app_actor_employee(p_actor_id);
  v_allowed    text[];
  v_old        employee_profiles;
  v_new        employee_profiles;
  v_changed    text[];
  v_constraint text;
begin
  perform app_require_actor(p_actor_id);

  v_allowed := case p_section
    when 'intro'            then array['preferred_name', 'pronouns', 'bio']
    when 'contact'          then array['phone', 'share_phone', 'chat_app', 'chat_handle', 'meeting_url', 'home_city', 'desk']
    when 'links'            then array['linkedin_url', 'github_url', 'x_url', 'website_url']
    when 'about'            then array['about_md']
    when 'responsibilities' then array['responsibilities_md']
    when 'projects'         then array['projects_md']
  end;
  if v_allowed is null then
    raise exception 'invalid_section' using errcode = 'AT422';
  end if;
  if jsonb_typeof(p_data) is distinct from 'object'
     or exists (select 1 from jsonb_object_keys(p_data) as k where k <> all(v_allowed)) then
    raise exception 'unknown_field' using errcode = 'AT422';
  end if;

  insert into employee_profiles (employee_id) values (v_me) on conflict (employee_id) do nothing;
  select * into v_old from employee_profiles where employee_id = v_me for update;

  begin
    case p_section
      when 'intro' then
        update employee_profiles set
          preferred_name = nullif(btrim(p_data ->> 'preferred_name'), ''),
          pronouns       = nullif(btrim(p_data ->> 'pronouns'), ''),
          bio            = nullif(btrim(p_data ->> 'bio'), '')
        where employee_id = v_me;
      when 'contact' then
        update employee_profiles set
          phone       = nullif(btrim(p_data ->> 'phone'), ''),
          share_phone = coalesce((p_data ->> 'share_phone')::boolean, false),
          chat_app    = nullif(p_data ->> 'chat_app', '')::chat_app,
          chat_handle = nullif(btrim(p_data ->> 'chat_handle'), ''),
          meeting_url = nullif(btrim(p_data ->> 'meeting_url'), ''),
          home_city   = nullif(btrim(p_data ->> 'home_city'), ''),
          desk        = nullif(btrim(p_data ->> 'desk'), '')
        where employee_id = v_me;
      when 'links' then
        update employee_profiles set
          linkedin_url = nullif(btrim(p_data ->> 'linkedin_url'), ''),
          github_url   = nullif(btrim(p_data ->> 'github_url'), ''),
          x_url        = nullif(btrim(p_data ->> 'x_url'), ''),
          website_url  = nullif(btrim(p_data ->> 'website_url'), '')
        where employee_id = v_me;
      when 'about' then
        update employee_profiles set about_md = nullif(btrim(p_data ->> 'about_md'), '') where employee_id = v_me;
      when 'responsibilities' then
        update employee_profiles set responsibilities_md = nullif(btrim(p_data ->> 'responsibilities_md'), '') where employee_id = v_me;
      when 'projects' then
        update employee_profiles set projects_md = nullif(btrim(p_data ->> 'projects_md'), '') where employee_id = v_me;
    end case;
  exception
    when check_violation then
      get stacked diagnostics v_constraint = constraint_name;
      raise exception '%',
        case
          when v_constraint = 'profile_phone_format' then 'invalid_phone'
          when v_constraint = 'profile_chat_pair' then 'chat_incomplete'
          when v_constraint like '%\_url' then 'invalid_link'
          else 'too_long'
        end
        using errcode = 'AT422';
    when invalid_text_representation then
      raise exception 'invalid_chat_app' using errcode = 'AT422';
  end;

  select * into v_new from employee_profiles where employee_id = v_me;

  select coalesce(array_agg(n.key order by n.key), '{}') into v_changed
  from jsonb_each(to_jsonb(v_new)) as n
  where n.key not in ('employee_id', 'updated_at')
    and n.value is distinct from to_jsonb(v_old) -> n.key;

  if cardinality(v_changed) > 0 then
    insert into audit_log (actor_id, action, entity, entity_id, details)
    values (p_actor_id, 'profile.updated', 'employee', v_me,
            jsonb_build_object('section', p_section, 'fields', to_jsonb(v_changed)));
  end if;
end;
$$;