-- Everyone's documents. The person and HR (documents.manage) read and add them; managers never
-- see them. HR's own additions (letters, tax forms) only HR can remove.

-- HR (and admins).
create or replace function documents_can_manage(p_actor_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select app_permission_scope(p_actor_id, 'documents.manage') is not distinct from 'all';
$$;
revoke execute on function documents_can_manage(uuid) from public, app_exec;

-- The person themselves, or HR.
create or replace function documents_can_see(p_actor_id uuid, p_employee_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select p_employee_id = app_actor_employee(p_actor_id) or documents_can_manage(p_actor_id);
$$;
revoke execute on function documents_can_see(uuid, uuid) from public, app_exec;

-- A file name made safe to show and to hand back on download.
create or replace function documents_clean_name(p_name text)
returns text
language sql
immutable
set search_path = public, pg_temp
as $$
  select left(coalesce(nullif(regexp_replace(btrim(coalesce(p_name, '')), '[\\/\x00-\x1f]', '_', 'g'), ''), 'file'), 120);
$$;
revoke execute on function documents_clean_name(text) from public, app_exec;

-- Files a finished upload as someone's document. The upload must be the adder's own and still
-- pending. Internal: the callers check who may add.
create or replace function documents_attach(
  p_employee_id      uuid,
  p_by               uuid,
  p_category         document_category,
  p_title            text,
  p_required_type_id uuid,
  p_upload_id        uuid,
  p_file_name        text,
  p_size             integer,
  p_source           document_source,
  p_onboarding_kind  onboarding_document_kind
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_title text := btrim(coalesce(p_title, ''));
  v_id    uuid;
begin
  if char_length(v_title) not between 1 and 120 then
    raise exception 'title_invalid' using errcode = 'AT422';
  end if;
  if p_required_type_id is not null
     and not exists (select 1 from required_document_types r where r.id = p_required_type_id) then
    raise exception 'type_invalid' using errcode = 'AT422';
  end if;
  update uploads u set status = 'attached'
  where u.id = p_upload_id and u.owner_id = p_by and u.status = 'pending';
  if not found then
    raise exception 'invalid_upload' using errcode = 'AT422';
  end if;

  insert into employee_documents (employee_id, category, title, required_type_id, upload_id,
                                  file_name, size_bytes, source, onboarding_kind, added_by)
  values (p_employee_id, p_category, v_title, p_required_type_id, p_upload_id,
          documents_clean_name(p_file_name), greatest(coalesce(p_size, 1), 1), p_source,
          p_onboarding_kind, p_by)
  returning id into v_id;
  insert into employee_document_events (employee_id, kind, title, actor_id)
  values (p_employee_id, 'added', v_title, p_by);
  return v_id;
end;
$$;
revoke execute on function documents_attach(uuid, uuid, document_category, text, uuid, uuid, text, integer, document_source, onboarding_document_kind)
  from public, app_exec;

-- Takes a document away: the row goes, its file is left for the cleanup job.
create or replace function documents_detach(p_document_id uuid, p_by uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_doc employee_documents;
begin
  delete from employee_documents d where d.id = p_document_id returning * into v_doc;
  if v_doc.id is null then
    return;
  end if;
  update uploads u set status = 'expired' where u.id = v_doc.upload_id;
  insert into employee_document_events (employee_id, kind, title, actor_id)
  values (v_doc.employee_id, 'removed', v_doc.title, p_by);
end;
$$;
revoke execute on function documents_detach(uuid, uuid) from public, app_exec;

-- What the viewer may do here: HR or not, and whose documents are their own.
create or replace function documents_viewer(p_actor_id uuid)
returns table (can_manage boolean, employee_id uuid)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  return query select documents_can_manage(p_actor_id), app_actor_employee(p_actor_id);
end;
$$;

-- One person's documents, newest first in each category.
create or replace function documents_list(p_actor_id uuid, p_employee_id uuid)
returns table (
  id               uuid,
  category         document_category,
  title            text,
  required_type_id uuid,
  file_name        text,
  size_bytes       integer,
  source           document_source,
  added_by         text,
  added_by_me      boolean,
  created_at       timestamptz,
  can_remove       boolean
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me uuid := app_actor_employee(p_actor_id);
  v_hr boolean := documents_can_manage(p_actor_id);
begin
  perform app_require_actor(p_actor_id);
  if not documents_can_see(p_actor_id, p_employee_id) then
    raise exception 'Not allowed: documents' using errcode = 'AT403';
  end if;
  return query
  select d.id, d.category, d.title, d.required_type_id, d.file_name, d.size_bytes, d.source,
         au.name, d.added_by = v_me, d.created_at,
         v_hr or d.source <> 'hr'
  from employee_documents d
  left join employees a on a.id = d.added_by
  left join users au on au.id = a.user_id
  where d.employee_id = p_employee_id
  order by d.category, d.created_at desc;
end;
$$;

-- The documents everyone needs, and whether this person has each (since: their first one).
create or replace function documents_required(p_actor_id uuid, p_employee_id uuid)
returns table (id uuid, title text, category document_category, since timestamptz)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  if not documents_can_see(p_actor_id, p_employee_id) then
    raise exception 'Not allowed: documents' using errcode = 'AT403';
  end if;
  return query
  select r.id, r.title, r.category,
         (select min(d.created_at) from employee_documents d
          where d.employee_id = p_employee_id and d.required_type_id = r.id)
  from required_document_types r
  order by r.position, r.title;
end;
$$;

-- The list everyone can pick from when saying what a file is.
create or replace function documents_required_types(p_actor_id uuid)
returns table (id uuid, title text, category document_category, sort_order smallint)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  return query
  select r.id, r.title, r.category, r.position from required_document_types r
  order by r.position, r.title;
end;
$$;

-- Who did what lately, newest first.
create or replace function documents_activity(p_actor_id uuid, p_employee_id uuid)
returns table (kind text, title text, actor text, created_at timestamptz)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  if not documents_can_manage(p_actor_id) then
    raise exception 'Not allowed: documents.manage' using errcode = 'AT403';
  end if;
  return query
  select ev.kind, ev.title, u.name, ev.created_at
  from employee_document_events ev
  left join employees e on e.id = ev.actor_id
  left join users u on u.id = e.user_id
  where ev.employee_id = p_employee_id
  order by ev.created_at desc
  limit 5;
end;
$$;

-- Adds a document: the person for themselves, or HR for anyone (then it's "from HR").
create or replace function documents_add(
  p_actor_id         uuid,
  p_employee_id      uuid,
  p_category         document_category,
  p_title            text,
  p_required_type_id uuid,
  p_upload_id        uuid,
  p_file_name        text,
  p_size             integer
)
returns table (document_id uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me uuid := app_actor_employee(p_actor_id);
begin
  perform app_require_actor(p_actor_id);
  if not documents_can_see(p_actor_id, p_employee_id) then
    raise exception 'Not allowed: documents' using errcode = 'AT403';
  end if;
  if not exists (select 1 from employees e where e.id = p_employee_id) or p_category is null then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  return query
  select documents_attach(p_employee_id, v_me, p_category, p_title, p_required_type_id,
                          p_upload_id, p_file_name, p_size,
                          case when p_employee_id = v_me then 'self' else 'hr' end::document_source,
                          null);
end;
$$;

-- Renames a document, moves it to another category, or says which required one it is.
create or replace function documents_update(
  p_actor_id         uuid,
  p_document_id      uuid,
  p_category         document_category,
  p_title            text,
  p_required_type_id uuid
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_doc   employee_documents;
  v_title text := btrim(coalesce(p_title, ''));
begin
  perform app_require_actor(p_actor_id);
  select * into v_doc from employee_documents d where d.id = p_document_id for update;
  if v_doc.id is null then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  if not documents_can_see(p_actor_id, v_doc.employee_id)
     or (v_doc.source = 'hr' and not documents_can_manage(p_actor_id)) then
    raise exception 'Not allowed: documents' using errcode = 'AT403';
  end if;
  if char_length(v_title) not between 1 and 120 then
    raise exception 'title_invalid' using errcode = 'AT422';
  end if;
  if p_required_type_id is not null
     and not exists (select 1 from required_document_types r where r.id = p_required_type_id) then
    raise exception 'type_invalid' using errcode = 'AT422';
  end if;
  update employee_documents d
  set category = coalesce(p_category, d.category), title = v_title,
      required_type_id = p_required_type_id
  where d.id = p_document_id;
  insert into employee_document_events (employee_id, kind, title, actor_id)
  values (v_doc.employee_id, 'changed', v_title, app_actor_employee(p_actor_id));
end;
$$;

-- Removes a document. The person can't remove what HR added. A welcome-page document going
-- unticks the onboarding to-do if it was the last of its kind.
create or replace function documents_remove(p_actor_id uuid, p_document_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_doc employee_documents;
  v_me  uuid := app_actor_employee(p_actor_id);
  v_onb uuid;
begin
  perform app_require_actor(p_actor_id);
  select * into v_doc from employee_documents d where d.id = p_document_id for update;
  if v_doc.id is null then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  if not documents_can_see(p_actor_id, v_doc.employee_id) then
    raise exception 'Not allowed: documents' using errcode = 'AT403';
  end if;
  if v_doc.source = 'hr' and not documents_can_manage(p_actor_id) then
    raise exception 'added_by_hr' using errcode = 'AT422';
  end if;
  perform documents_detach(v_doc.id, v_me);
  if v_doc.onboarding_kind is not null then
    select o.id into v_onb from onboardings o where o.employee_id = v_doc.employee_id;
    if v_onb is not null then
      perform onboarding_sync_documents(v_onb, v_me);
    end if;
  end if;
end;
$$;

-- Where a document's file is, for a short-lived link: the person and HR (zero rows otherwise).
create or replace function documents_file(p_actor_id uuid, p_document_id uuid)
returns table (storage_key text, file_name text, content_type text)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  return query
  select u.storage_key, d.file_name, u.content_type
  from employee_documents d
  join uploads u on u.id = d.upload_id
  where d.id = p_document_id and documents_can_see(p_actor_id, d.employee_id);
end;
$$;

-- HR adds a required document (p_id null) or renames one.
create or replace function documents_required_save(
  p_actor_id uuid,
  p_id       uuid,
  p_title    text,
  p_category document_category
)
returns table (type_id uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_title text := btrim(coalesce(p_title, ''));
  v_id    uuid;
begin
  perform app_require_scope_all(p_actor_id, 'documents.manage');
  if char_length(v_title) not between 1 and 80 then
    raise exception 'title_invalid' using errcode = 'AT422';
  end if;
  if p_category is null then
    raise exception 'category_required' using errcode = 'AT422';
  end if;
  if exists (select 1 from required_document_types r
             where lower(r.title) = lower(v_title) and r.id is distinct from p_id) then
    raise exception 'title_taken' using errcode = 'AT422';
  end if;
  if p_id is null then
    insert into required_document_types (title, category, position)
    values (v_title, p_category,
            coalesce((select max(r.position) + 1 from required_document_types r), 1))
    returning id into v_id;
  else
    update required_document_types r set title = v_title, category = p_category
    where r.id = p_id returning r.id into v_id;
    if v_id is null then
      raise exception 'not_found' using errcode = 'AT422';
    end if;
  end if;
  return query select v_id;
end;
$$;

-- HR takes a document off the list. Files already tagged with it stay, untagged.
create or replace function documents_required_remove(p_actor_id uuid, p_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform app_require_scope_all(p_actor_id, 'documents.manage');
  delete from required_document_types r where r.id = p_id;
  if not found then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
end;
$$;

-- HR reminds someone what's missing: once a day a person. Returns who to write to and what.
create or replace function documents_claim_reminder(
  p_actor_id    uuid,
  p_employee_id uuid,
  p_today       date
)
returns table (name text, email text, missing text[])
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_missing text[];
begin
  perform app_require_scope_all(p_actor_id, 'documents.manage');
  select array(select r.title from required_document_types r
               where not exists (select 1 from employee_documents d
                                 where d.employee_id = p_employee_id and d.required_type_id = r.id)
               order by r.position, r.title)
  into v_missing;
  if cardinality(v_missing) = 0 then
    raise exception 'nothing_missing' using errcode = 'AT422';
  end if;
  insert into document_reminders (employee_id, sent_on, sent_by)
  values (p_employee_id, p_today, app_actor_employee(p_actor_id))
  on conflict do nothing;
  if not found then
    raise exception 'already_reminded' using errcode = 'AT422';
  end if;
  return query
  select u.name, u.email, v_missing
  from employees e join users u on u.id = e.user_id
  where e.id = p_employee_id and u.status = 'active';
end;
$$;
