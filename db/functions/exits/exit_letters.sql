-- Relieving and experience letters. HR (exits.manage) edits the templates and approves each
-- leaver's letters; the leaver gives a personal email; the daily job sends approved letters on
-- the last working day. Letters are drafted in the app from the facts these functions return.

create or replace function exits_can_manage(p_actor_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select app_permission_scope(p_actor_id, 'exits.manage') is not distinct from 'all';
$$;
revoke execute on function exits_can_manage(uuid) from public, app_exec;

-- The {fields} a template may use. Keep in step with LETTER_FIELDS in the app.
create or replace function exit_letters_fields()
returns text[]
language sql
immutable
set search_path = public, pg_temp
as $$
  select array['name', 'first_name', 'employee_id', 'title', 'department', 'join_date',
               'last_day', 'exit_reason', 'his_her', 'him_her'];
$$;

-- Raises a rule if the wording is out of bounds or names a field we don't fill in.
create or replace function exit_letters_check(p_heading text, p_body text)
returns void
language plpgsql
immutable
set search_path = public, pg_temp
as $$
declare
  v_field text;
begin
  if char_length(btrim(coalesce(p_heading, ''))) not between 1 and 80 then
    raise exception 'heading_invalid' using errcode = 'AT422';
  end if;
  if char_length(btrim(coalesce(p_body, ''))) not between 1 and 4000 then
    raise exception 'body_invalid' using errcode = 'AT422';
  end if;
  for v_field in select (regexp_matches(p_heading || ' ' || p_body, '\{([^{}]*)\}', 'g'))[1] loop
    if not v_field = any (exit_letters_fields()) then
      raise exception 'unknown_field' using errcode = 'AT422';
    end if;
  end loop;
end;
$$;
revoke execute on function exit_letters_check(text, text) from public, app_exec;

-- Someone whose exit is set: on notice, or gone.
create or replace function exits_is_leaving(p_employee_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (select 1 from employees e
                 where e.id = p_employee_id and e.last_working_day is not null
                   and e.status in ('notice_period', 'exited'));
$$;
revoke execute on function exits_is_leaving(uuid) from public, app_exec;

-- Who may sign: active people who hold exits.manage.
create or replace function exit_signatories(p_actor_id uuid)
returns table (id uuid, name text, title text)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_scope_all(p_actor_id, 'exits.manage');
  return query
  select e.id, u.name, e.title
  from employees e join users u on u.id = e.user_id
  where e.status = 'active' and exits_can_manage(u.id)
  order by u.name;
end;
$$;

create or replace function exit_letter_templates_list(p_actor_id uuid)
returns table (kind exit_letter_kind, heading text, body text, updated_at timestamptz)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_scope_all(p_actor_id, 'exits.manage');
  return query select t.kind, t.heading, t.body, t.updated_at
               from exit_letter_templates t order by t.kind;
end;
$$;

create or replace function exit_letter_settings_get(p_actor_id uuid)
returns table (company_name text, address text, signatory_id uuid)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_scope_all(p_actor_id, 'exits.manage');
  return query select s.company_name, s.address, s.signatory_id from exit_letter_settings s;
end;
$$;

create or replace function exit_letter_template_save(
  p_actor_id uuid,
  p_kind     exit_letter_kind,
  p_heading  text,
  p_body     text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform app_require_scope_all(p_actor_id, 'exits.manage');
  perform exit_letters_check(p_heading, p_body);
  update exit_letter_templates t
  set heading = btrim(p_heading), body = btrim(p_body), updated_by = app_actor_employee(p_actor_id)
  where t.kind = p_kind;
end;
$$;

create or replace function exit_letter_settings_save(
  p_actor_id     uuid,
  p_company_name text,
  p_address      text,
  p_signatory_id uuid
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform app_require_scope_all(p_actor_id, 'exits.manage');
  if char_length(btrim(coalesce(p_company_name, ''))) not between 1 and 120 then
    raise exception 'company_invalid' using errcode = 'AT422';
  end if;
  if char_length(btrim(coalesce(p_address, ''))) not between 1 and 200 then
    raise exception 'address_invalid' using errcode = 'AT422';
  end if;
  if p_signatory_id is not null
     and not exists (select 1 from exit_signatories(p_actor_id) s where s.id = p_signatory_id) then
    raise exception 'signatory_invalid' using errcode = 'AT422';
  end if;
  update exit_letter_settings s
  set company_name = btrim(p_company_name), address = btrim(p_address),
      signatory_id = p_signatory_id, updated_by = app_actor_employee(p_actor_id);
end;
$$;

-- What a letter says about a person. Internal: callers check who may read it.
create or replace function exits_facts(p_employee_id uuid)
returns table (
  employee_id uuid, name text, emp_code text, title text, department text, join_date date,
  last_day date, exit_reason exit_reason, pronouns text, status employment_status,
  work_email text, personal_email text
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select e.id, u.name, e.emp_code, e.title, d.name, e.join_date, e.last_working_day,
         e.exit_reason, p.pronouns, e.status, u.email, c.personal_email
  from employees e
  join users u on u.id = e.user_id
  join departments d on d.id = e.department_id
  left join employee_profiles p on p.employee_id = e.id
  left join exit_contacts c on c.employee_id = e.id
  where e.id = p_employee_id;
$$;
revoke execute on function exits_facts(uuid) from public, app_exec;

-- HR: the person's facts for their letters. No row: they aren't leaving.
create or replace function exit_person(p_actor_id uuid, p_employee_id uuid)
returns table (
  employee_id uuid, name text, emp_code text, title text, department text, join_date date,
  last_day date, exit_reason exit_reason, pronouns text, status employment_status,
  work_email text, personal_email text
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_scope_all(p_actor_id, 'exits.manage');
  if not exits_is_leaving(p_employee_id) then
    return;
  end if;
  return query select * from exits_facts(p_employee_id);
end;
$$;

-- HR: both letters for a leaver, as they'd go out now.
create or replace function exit_person_letters(p_actor_id uuid, p_employee_id uuid)
returns table (
  kind exit_letter_kind, heading text, body text, custom boolean,
  signatory_id uuid, signatory_name text, signatory_title text,
  approved_at timestamptz, approved_by text, sent_at timestamptz, document_id uuid
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_scope_all(p_actor_id, 'exits.manage');
  if not exits_is_leaving(p_employee_id) then
    return;
  end if;
  return query
  select t.kind,
         coalesce(l.approved_heading, l.heading, t.heading),
         coalesce(l.approved_body, l.body, t.body),
         l.body is not null,
         s.id, su.name, s.title,
         l.approved_at, au.name, l.sent_at, l.document_id
  from exit_letter_templates t
  left join exit_letters l on l.employee_id = p_employee_id and l.kind = t.kind
  cross join exit_letter_settings st
  left join employees s
    on s.id = coalesce(l.approved_signatory, l.signatory_id, st.signatory_id)
  left join users su on su.id = s.user_id
  left join employees a on a.id = l.approved_by
  left join users au on au.id = a.user_id
  order by t.kind;
end;
$$;

-- Fails unless the letter may still change: they're leaving and it hasn't gone out.
create or replace function exits_letter_open(p_employee_id uuid, p_kind exit_letter_kind)
returns void
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if not exits_is_leaving(p_employee_id) then
    raise exception 'not_leaving' using errcode = 'AT422';
  end if;
  if exists (select 1 from exit_letters l
             where l.employee_id = p_employee_id and l.kind = p_kind and l.sent_at is not null) then
    raise exception 'already_sent' using errcode = 'AT422';
  end if;
end;
$$;
revoke execute on function exits_letter_open(uuid, exit_letter_kind) from public, app_exec;

-- HR: this person's own wording (null heading and body: back to the template) and signatory.
-- Any change takes back an approval.
create or replace function exit_letter_save(
  p_actor_id     uuid,
  p_employee_id  uuid,
  p_kind         exit_letter_kind,
  p_heading      text,
  p_body         text,
  p_signatory_id uuid
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform app_require_scope_all(p_actor_id, 'exits.manage');
  perform exits_letter_open(p_employee_id, p_kind);
  if p_body is not null or p_heading is not null then
    perform exit_letters_check(p_heading, p_body);
  end if;
  if p_signatory_id is not null
     and not exists (select 1 from exit_signatories(p_actor_id) s where s.id = p_signatory_id) then
    raise exception 'signatory_invalid' using errcode = 'AT422';
  end if;
  insert into exit_letters (employee_id, kind, heading, body, signatory_id)
  values (p_employee_id, p_kind,
          case when p_body is null then null else btrim(p_heading) end,
          case when p_body is null then null else btrim(p_body) end,
          p_signatory_id)
  on conflict (employee_id, kind) do update
  set heading = excluded.heading, body = excluded.body, signatory_id = excluded.signatory_id,
      approved_heading = null, approved_body = null, approved_signatory = null,
      approved_by = null, approved_at = null;
end;
$$;

-- HR: approve (freezing the wording and signatory) or take an approval back.
-- Returns whether the letter is due now: approved, and the last day has come.
create or replace function exit_letter_approve(
  p_actor_id    uuid,
  p_employee_id uuid,
  p_kind        exit_letter_kind,
  p_approve     boolean,
  p_today       date
)
returns table (due boolean)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_heading   text;
  v_body      text;
  v_signatory uuid;
begin
  perform app_require_scope_all(p_actor_id, 'exits.manage');
  perform exits_letter_open(p_employee_id, p_kind);
  if not p_approve then
    update exit_letters l
    set approved_heading = null, approved_body = null, approved_signatory = null,
        approved_by = null, approved_at = null
    where l.employee_id = p_employee_id and l.kind = p_kind;
    return query select false;
    return;
  end if;
  select coalesce(l.heading, t.heading), coalesce(l.body, t.body),
         coalesce(l.signatory_id, s.signatory_id)
  into v_heading, v_body, v_signatory
  from exit_letter_templates t
  cross join exit_letter_settings s
  left join exit_letters l on l.employee_id = p_employee_id and l.kind = t.kind
  where t.kind = p_kind;
  if v_signatory is null
     or not exists (select 1 from employees e where e.id = v_signatory and e.status = 'active') then
    raise exception 'no_signatory' using errcode = 'AT422';
  end if;
  insert into exit_letters (employee_id, kind, approved_heading, approved_body,
                            approved_signatory, approved_by, approved_at)
  values (p_employee_id, p_kind, v_heading, v_body, v_signatory,
          app_actor_employee(p_actor_id), now())
  on conflict (employee_id, kind) do update
  set approved_heading = excluded.approved_heading, approved_body = excluded.approved_body,
      approved_signatory = excluded.approved_signatory, approved_by = excluded.approved_by,
      approved_at = excluded.approved_at;
  return query
  select e.last_working_day <= p_today from employees e where e.id = p_employee_id;
end;
$$;

-- The leaver (while on notice) or HR: where to send the letters. Empty: no personal address.
create or replace function exit_contact_save(p_actor_id uuid, p_employee_id uuid, p_email text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_me    uuid := app_actor_employee(p_actor_id);
  v_email text := lower(btrim(coalesce(p_email, '')));
begin
  perform app_require_actor(p_actor_id);
  if not exits_can_manage(p_actor_id) then
    if v_me is distinct from p_employee_id
       or not exists (select 1 from employees e
                      where e.id = p_employee_id and e.status = 'notice_period') then
      raise exception 'Not allowed: exit contact' using errcode = 'AT403';
    end if;
  end if;
  if not exits_is_leaving(p_employee_id) then
    raise exception 'not_leaving' using errcode = 'AT422';
  end if;
  if v_email = '' then
    delete from exit_contacts c where c.employee_id = p_employee_id;
    return;
  end if;
  if char_length(v_email) > 254 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'email_invalid' using errcode = 'AT422';
  end if;
  if exists (select 1 from users u where lower(u.email) = v_email) then
    raise exception 'email_is_work' using errcode = 'AT422';
  end if;
  insert into exit_contacts (employee_id, personal_email, updated_by)
  values (p_employee_id, v_email, v_me)
  on conflict (employee_id) do update
  set personal_email = excluded.personal_email, updated_by = excluded.updated_by;
end;
$$;

-- The leaver's own "Before you go": no row unless they're on notice.
create or replace function exit_mine(p_actor_id uuid)
returns table (
  employee_id uuid, last_day date, personal_email text,
  relieving_approved boolean, relieving_sent boolean,
  experience_approved boolean, experience_sent boolean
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
  select e.id, e.last_working_day, c.personal_email,
         coalesce(r.approved_at is not null, false), coalesce(r.sent_at is not null, false),
         coalesce(x.approved_at is not null, false), coalesce(x.sent_at is not null, false)
  from employees e
  left join exit_contacts c on c.employee_id = e.id
  left join exit_letters r on r.employee_id = e.id and r.kind = 'relieving'
  left join exit_letters x on x.employee_id = e.id and x.kind = 'experience'
  where e.id = v_me and e.status = 'notice_period' and e.last_working_day is not null;
end;
$$;

-- For the sidebar: is the signed-in person on notice?
create or replace function exit_is_leaving_user(p_actor_id uuid)
returns table (leaving boolean)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (select 1 from employees e
                 where e.user_id = p_actor_id and e.status = 'notice_period'
                   and e.last_working_day is not null);
$$;

-- ---- The daily job ----

-- Approved letters whose day has come, with everything the PDF and the email need.
create or replace function job_exit_letters_due(p_today date)
returns table (
  letter_id uuid, kind exit_letter_kind, heading text, body text,
  employee_id uuid, name text, emp_code text, title text, department text, join_date date,
  last_day date, exit_reason exit_reason, pronouns text, status employment_status,
  work_email text, personal_email text,
  signatory_name text, signatory_title text, company_name text, address text
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select l.id, l.kind, l.approved_heading, l.approved_body,
         f.employee_id, f.name, f.emp_code, f.title, f.department, f.join_date, f.last_day,
         f.exit_reason, f.pronouns, f.status, f.work_email, f.personal_email,
         su.name, s.title, st.company_name, st.address
  from exit_letters l
  cross join lateral exits_facts(l.employee_id) f
  cross join exit_letter_settings st
  left join employees s on s.id = l.approved_signatory
  left join users su on su.id = s.user_id
  where l.approved_at is not null and l.sent_at is null and f.last_day <= p_today
  order by f.last_day, f.name, l.kind;
$$;

-- Files a sent letter's PDF in the person's documents. Safe to call twice.
create or replace function job_exit_letter_sent(
  p_letter_id   uuid,
  p_storage_key text,
  p_file_name   text,
  p_size        integer
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_l      exit_letters;
  v_upload uuid;
  v_doc    uuid;
begin
  select * into v_l from exit_letters l where l.id = p_letter_id for update;
  if v_l.id is null or v_l.sent_at is not null then
    return;
  end if;
  insert into uploads (owner_id, storage_key, content_type, status)
  values (coalesce(v_l.approved_by, v_l.employee_id), p_storage_key, 'application/pdf', 'attached')
  returning id into v_upload;
  insert into employee_documents (employee_id, category, title, upload_id, file_name, size_bytes,
                                  source, added_by)
  values (v_l.employee_id, 'letters', v_l.approved_heading, v_upload, p_file_name,
          greatest(p_size, 1), 'hr', v_l.approved_by)
  returning id into v_doc;
  insert into employee_document_events (employee_id, kind, title, actor_id)
  values (v_l.employee_id, 'added', v_l.approved_heading, v_l.approved_by);
  update exit_letters l set sent_at = now(), document_id = v_doc where l.id = p_letter_id;
end;
$$;

-- Once a day: leavers within three days of their last day (or up to a week after) whose letters
-- aren't both approved. No rows if today's reminder already went.
create or replace function job_exit_letter_reminders(p_today date)
returns table (employee_id uuid, name text, last_day date, missing integer)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  if not exists (
    select 1 from employees e
    where e.last_working_day between p_today - 7 and p_today + 3
      and e.status in ('notice_period', 'exited')
      and (select count(*) from exit_letters l
           where l.employee_id = e.id and l.approved_at is not null) < 2) then
    return;
  end if;
  insert into exit_letter_reminders (day) values (p_today) on conflict do nothing;
  if not found then
    return;
  end if;
  return query
  select e.id, u.name, e.last_working_day,
         2 - (select count(*)::int from exit_letters l
              where l.employee_id = e.id and l.approved_at is not null)
  from employees e join users u on u.id = e.user_id
  where e.last_working_day between p_today - 7 and p_today + 3
    and e.status in ('notice_period', 'exited')
    and (select count(*) from exit_letters l
         where l.employee_id = e.id and l.approved_at is not null) < 2
  order by e.last_working_day, u.name;
end;
$$;

-- Who gets that reminder: active people with exits.manage.
create or replace function job_exit_hr_recipients()
returns table (name text, email text)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select u.name, u.email
  from employees e join users u on u.id = e.user_id
  where e.status = 'active' and u.status = 'active' and exits_can_manage(u.id)
  order by u.name;
$$;
