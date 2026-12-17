-- One person, as HR sees them: the job record, the account behind it, and who reports to them.
-- No row when the id is unknown.
create or replace function hr_get_employee(p_actor_id uuid, p_employee_id uuid)
returns table (
  employee_id      uuid,
  name             text,
  email            text,
  stage            text,
  title            text,
  department_id    uuid,
  department       text,
  location_id      uuid,
  location         text,
  manager_id       uuid,
  manager_name     text,
  manager_title    text,
  join_date        text,
  emp_code         text,
  birth_date       text,
  has_password     boolean,
  has_google       boolean,
  last_login_at    timestamptz,
  roles            text[],
  direct_reports   jsonb,
  last_working_day text,
  exit_reason      text,
  exit_note        text,
  exit_reports_to  uuid,
  exit_reports_to_name text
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
  select e.id, u.name, u.email, hr_employee_stage(u.status, e.status),
         e.title, d.id, d.name, l.id, l.name, m.id, mu.name, m.title,
         e.join_date::text, e.emp_code, e.birth_date::text,
         u.password_hash is not null,
         exists (select 1 from oauth_accounts o where o.user_id = u.id and o.provider = 'google'),
         u.last_login_at,
         array(select r.key::text from user_roles ur join roles r on r.id = ur.role_id
               where ur.user_id = u.id order by r.key),
         coalesce((select jsonb_agg(jsonb_build_object('id', re.id, 'name', ru.name) order by ru.name)
                   from employees re join users ru on ru.id = re.user_id
                   where re.manager_id = e.id and re.status <> 'exited'), '[]'::jsonb),
         e.last_working_day::text, e.exit_reason::text, e.exit_note, e.exit_reports_to,
         (select xu.name from employees x join users xu on xu.id = x.user_id
          where x.id = e.exit_reports_to)
  from employees e
  join users u          on u.id = e.user_id
  join departments d    on d.id = e.department_id
  join locations l      on l.id = e.location_id
  left join employees m on m.id = e.manager_id
  left join users mu    on mu.id = m.user_id
  where e.id = p_employee_id;
end;
$$;
