-- Who am I: just enough for links to my profile and for my own avatar.
create or replace function profile_get_mine(p_actor_id uuid)
returns table (
  employee_id uuid, name text, email text, title text,
  photo_version integer  -- null when I have no photo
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
         case when p.photo_upload_id is not null then p.photo_version end
  from employees e
  join users u on u.id = e.user_id
  left join employee_profiles p on p.employee_id = e.id
  where e.id = v_me;
end;
$$;
