-- The "About" part of anyone's profile. The phone is only returned to its owner, or to
-- colleagues when the owner chose to share it: otherwise it never leaves the database.
create or replace function people_get_profile_about(p_actor_id uuid, p_employee_id uuid)
returns table (
  is_me boolean, phone text, pronouns text, bio text,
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
  select e.id = v_me,
         case when e.id = v_me or p.share_phone then p.phone end,
         p.pronouns, p.bio, p.linkedin_url, p.github_url, p.x_url, p.website_url
  from employees e
  left join employee_profiles p on p.employee_id = e.id
  where e.id = p_employee_id and e.archived_at is null;
end;
$$;