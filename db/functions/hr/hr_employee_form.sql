-- Everything the Add employee form needs to offer, in one row.
create or replace function hr_employee_form_options(p_actor_id uuid)
returns table (
  departments      jsonb,
  locations        jsonb,
  managers         jsonb,
  next_emp_code    text,
  can_assign_roles boolean
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_scope_all(p_actor_id, 'employee.manage');

  return query
  select
    coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'name', d.name) order by d.name)
              from departments d), '[]'::jsonb),
    coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'name', l.name) order by l.name)
              from locations l), '[]'::jsonb),
    -- Anyone who could be a manager: signed up, working, not leaving.
    coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'name', u.name, 'title', e.title)
                               order by u.name)
              from employees e join users u on u.id = e.user_id
              where e.status = 'active' and e.archived_at is null and u.status = 'active'),
             '[]'::jsonb),
    hr_next_emp_code(),
    app_permission_scope(p_actor_id, 'access.role.assign') is not distinct from 'all';
end;
$$;

-- The next free employee ID, in the style the company already uses: after LUM031 comes LUM032.
-- Follows the newest employee's prefix; starts at EMP001 for an empty company.
create or replace function hr_next_emp_code()
returns text
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_prefix text;
  v_width  int;
  v_max    bigint;
begin
  select substring(e.emp_code from '^(\D*)\d+$') into v_prefix
  from employees e
  where e.emp_code ~ '^\D*\d+$'
  order by e.created_at desc, e.emp_code desc
  limit 1;

  if v_prefix is null then
    return 'EMP001';
  end if;

  select max(substring(e.emp_code from '(\d+)$')::bigint),
         max(char_length(substring(e.emp_code from '(\d+)$')))
  into v_max, v_width
  from employees e
  where e.emp_code ~ ('^' || regexp_replace(v_prefix, '([^A-Za-z0-9])', '\\\1', 'g') || '\d+$');

  return v_prefix || lpad((v_max + 1)::text, v_width, '0');
end;
$$;
