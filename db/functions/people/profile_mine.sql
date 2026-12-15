create or replace function profile_get_mine(p_actor_id uuid)
returns table (
  employee_id uuid, name text, email text, title text,
  phone text, share_phone boolean, pronouns text, bio text,
  linkedin_url text, github_url text, x_url text, website_url text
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
  select e.id, u.name, u.email, e.title,
         p.phone, coalesce(p.share_phone, false), p.pronouns, p.bio,
         p.linkedin_url, p.github_url, p.x_url, p.website_url
  from employees e
  join users u on u.id = e.user_id
  left join employee_profiles p on p.employee_id = e.id
  where e.id = v_me;
end;
$$;

create or replace function profile_update_mine(
  p_actor_id    uuid,
  p_phone       text,
  p_share_phone boolean,
  p_pronouns    text,
  p_bio         text,
  p_linkedin    text,
  p_github      text,
  p_x           text,
  p_website     text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_me         uuid := app_actor_employee(p_actor_id);
  v_old        employee_profiles;
  v_new        employee_profiles;
  v_changed    text[];
  v_constraint text;
begin
  perform app_require_actor(p_actor_id);

  select * into v_old from employee_profiles where employee_id = v_me;

  begin
    insert into employee_profiles
      (employee_id, phone, share_phone, pronouns, bio, linkedin_url, github_url, x_url, website_url)
    values (
      v_me,
      nullif(btrim(p_phone), ''), coalesce(p_share_phone, false),
      nullif(btrim(p_pronouns), ''), nullif(btrim(p_bio), ''),
      nullif(btrim(p_linkedin), ''), nullif(btrim(p_github), ''),
      nullif(btrim(p_x), ''), nullif(btrim(p_website), '')
    )
    on conflict (employee_id) do update set
      phone        = excluded.phone,
      share_phone  = excluded.share_phone,
      pronouns     = excluded.pronouns,
      bio          = excluded.bio,
      linkedin_url = excluded.linkedin_url,
      github_url   = excluded.github_url,
      x_url        = excluded.x_url,
      website_url  = excluded.website_url
    returning * into v_new;
  exception when check_violation then
    -- The constraint's name says which rule failed; turn it into a rule code for the UI.
    get stacked diagnostics v_constraint = constraint_name;
    raise exception '%',
      case
        when v_constraint = 'profile_phone_format' then 'invalid_phone'
        when v_constraint in ('profile_pronouns_length', 'profile_bio_length') then 'too_long'
        else 'invalid_link'
      end
      using errcode = 'AT422';
  end;

  -- Audit WHICH fields changed, never their values (a phone number doesn't belong in a log).
  select coalesce(array_agg(n.key order by n.key), '{}') into v_changed
  from jsonb_each(to_jsonb(v_new)) as n
  where n.key not in ('employee_id', 'updated_at')
    and n.value is distinct from coalesce(to_jsonb(v_old) -> n.key, 'null'::jsonb);

  if cardinality(v_changed) > 0 then
    insert into audit_log (actor_id, action, entity, entity_id, details)
    values (p_actor_id, 'profile.updated', 'employee', v_me, jsonb_build_object('fields', to_jsonb(v_changed)));
  end if;
end;
$$;