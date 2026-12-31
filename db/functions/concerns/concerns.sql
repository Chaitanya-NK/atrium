-- Report a concern: the reporter's side. A reporter reaches their case by id (named reports,
-- their own only) or by case code (anonymous ones). Functions that take a code never raise on a
-- wrong one: they record the miss and return found/ok = false, so the miss isn't rolled back.

-- Which permission handles a kind.
create or replace function rc_permission(p_kind concern_kind)
returns text
language sql
immutable
set search_path = public, pg_temp
as $$
  select case p_kind when 'harassment' then 'concern.harassment' when 'ethics' then 'concern.ethics'
                     else 'concern.general' end;
$$;
revoke execute on function rc_permission(concern_kind) from public, app_exec;

-- The employees who handle a kind and can still sign in.
create or replace function rc_handler_ids(p_kind concern_kind)
returns setof uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select e.id
  from users u
  join employees e on e.user_id = u.id
  where u.status = 'active' and e.status in ('active', 'notice_period')
    and exists (select 1 from user_roles ur
                join role_permissions rp on rp.role_id = ur.role_id
                join permissions p on p.id = rp.permission_id
                where ur.user_id = u.id and p.key = rc_permission(p_kind) and rp.scope = 'all');
$$;
revoke execute on function rc_handler_ids(concern_kind) from public, app_exec;

-- n working days after a day: weekends and company-wide holidays don't count.
create or replace function rc_working_days_after(p_from date, p_days integer)
returns date
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_day  date := p_from;
  v_left integer := p_days;
begin
  while v_left > 0 loop
    v_day := v_day + 1;
    if extract(isodow from v_day) <= 5
       and not exists (select 1 from holidays h
                       where h.date = v_day and not h.is_optional and h.location_id is null) then
      v_left := v_left - 1;
    end if;
  end loop;
  return v_day;
end;
$$;
revoke execute on function rc_working_days_after(date, integer) from public, app_exec;

-- A case code as stored: sha256 of its 12 characters, without the RC prefix, dashes or spaces.
-- Null when it can't be a code.
create or replace function rc_code_hash(p_code text)
returns bytea
language sql
immutable
set search_path = public, pg_temp
as $$
  select case when n ~ '^[A-HJ-NP-Z2-9]{12}$' then sha256(convert_to('rc:' || n, 'UTF8')) end
  from (select regexp_replace(regexp_replace(upper(coalesce(p_code, '')), '[^A-Z0-9]', '', 'g'),
                              '^RC(?=.{12}$)', '') as n) x;
$$;
revoke execute on function rc_code_hash(text) from public, app_exec;

-- The case a code opens, or null (and the miss is recorded). Ten misses an hour and it stops.
create or replace function rc_by_code(p_actor_id uuid, p_code text)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
begin
  delete from concern_code_misses m where m.user_id = p_actor_id and m.at < now() - interval '1 day';
  if (select count(*) from concern_code_misses m
      where m.user_id = p_actor_id and m.at > now() - interval '1 hour') >= 10 then
    raise exception 'too_many_tries' using errcode = 'AT422';
  end if;
  select c.id into v_id from concerns c where c.code_hash = rc_code_hash(p_code);
  if v_id is null then
    insert into concern_code_misses (user_id) values (p_actor_id);
  end if;
  return v_id;
end;
$$;
revoke execute on function rc_by_code(uuid, text) from public, app_exec;

-- The case the reporter means: by code if they give one, else their own named report by id.
create or replace function rc_reporter_case(p_actor_id uuid, p_id uuid, p_code text)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform app_require_actor(p_actor_id);
  if p_code is not null then
    return rc_by_code(p_actor_id, p_code);
  end if;
  return (select c.id from concerns c
          where c.id = p_id and not c.anonymous and c.reporter_id = app_actor_employee(p_actor_id));
end;
$$;
revoke execute on function rc_reporter_case(uuid, uuid, text) from public, app_exec;

-- A case as its reporter sees it: no handler names, no internal notes.
create or replace function rc_reporter_view(p_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'id', c.id, 'kind', c.kind, 'anonymous', c.anonymous, 'status', c.status,
    'body', c.body, 'happenedOn', c.happened_on, 'place', c.place, 'people', c.people,
    'receivedAt', c.received_at, 'acknowledgedAt', c.acknowledged_at,
    'acknowledgeBy', c.acknowledge_by, 'outcomeBy', c.outcome_by, 'closedAt', c.closed_at,
    'outcome', c.outcome, 'closingNote', c.closing_note,
    'files', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'name', f.file_name,
                                                          'size', f.size_bytes) order by f.created_at)
                       from concern_files f where f.concern_id = c.id and f.message_id is null and f.ready), '[]'),
    'messages', coalesce((select jsonb_agg(jsonb_build_object(
                            'id', m.id, 'fromReporter', m.from_reporter, 'body', m.body, 'at', m.created_at,
                            'files', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'name', f.file_name,
                                                                                   'size', f.size_bytes) order by f.created_at)
                                               from concern_files f where f.message_id = m.id and f.ready), '[]'))
                            order by m.created_at)
                          from concern_messages m where m.concern_id = c.id and not m.internal), '[]'))
  from concerns c where c.id = p_id;
$$;
revoke execute on function rc_reporter_view(uuid) from public, app_exec;

-- Tells a case's handlers something: its handler if it has one, else everyone for its kind.
-- Never the person who acted.
create or replace function rc_tell_handlers(p_id uuid, p_actor_employee uuid, p_type text, p_lead text,
                                            p_rest text, p_ref text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_c    concerns;
  v_kind text;
  v_to   uuid;
begin
  select * into v_c from concerns c where c.id = p_id;
  v_kind := case v_c.kind when 'harassment' then 'Harassment' when 'ethics' then 'Ethics and fraud'
                          when 'safety' then 'Safety' else 'Unfair treatment' end;
  for v_to in
    select h from rc_handler_ids(v_c.kind) h
    where v_c.handler_id is null or h = v_c.handler_id
  loop
    continue when v_to = p_actor_employee;
    perform notify_employee(v_to, 'people', p_type, p_lead, v_kind, p_rest,
                            '/concerns/manage/' || p_id, p_ref, true, true);
  end loop;
end;
$$;
revoke execute on function rc_tell_handlers(uuid, uuid, text, text, text, text) from public, app_exec;

-- Reports a concern. p: {kind, anonymous, body, happenedOn?, place?, people?}. An anonymous
-- report needs p_code, which the app made and shows once; only its hash is kept.
create or replace function rc_report(p_actor_id uuid, p jsonb, p_code text)
returns table (id uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me    uuid := app_actor_employee(p_actor_id);
  v_kind  concern_kind;
  v_anon  boolean := coalesce((p ->> 'anonymous')::boolean, false);
  v_body  text := btrim(coalesce(p ->> 'body', ''));
  v_day   date := nullif(p ->> 'happenedOn', '')::date;
  v_today date := (now() at time zone (select a.time_zone from attendance_policy a))::date;
  v_id    uuid;
begin
  perform app_require_actor(p_actor_id);
  begin
    v_kind := (p ->> 'kind')::concern_kind;
  exception when invalid_text_representation then
    raise exception 'invalid_kind' using errcode = 'AT422';
  end;
  if v_kind is null then
    raise exception 'invalid_kind' using errcode = 'AT422';
  end if;
  if char_length(v_body) < 10 or char_length(v_body) > 10000 then
    raise exception 'invalid_body' using errcode = 'AT422';
  end if;
  if v_day is not null and (v_day > v_today or v_day < v_today - 3650) then
    raise exception 'invalid_date' using errcode = 'AT422';
  end if;
  if char_length(coalesce(p ->> 'place', '')) > 200 or char_length(coalesce(p ->> 'people', '')) > 500 then
    raise exception 'invalid_details' using errcode = 'AT422';
  end if;
  if v_anon and rc_code_hash(p_code) is null then
    raise exception 'invalid_code' using errcode = 'AT422';
  end if;

  insert into concerns (kind, anonymous, reporter_id, code_hash, body, happened_on, place, people,
                        acknowledge_by, outcome_by)
  values (v_kind, v_anon, case when v_anon then null else v_me end,
          case when v_anon then rc_code_hash(p_code) end, v_body, v_day,
          btrim(coalesce(p ->> 'place', '')), btrim(coalesce(p ->> 'people', '')),
          rc_working_days_after(v_today, 2),
          v_today + case when v_kind = 'harassment' then 90 else 30 end)
  returning concerns.id into v_id;

  perform rc_tell_handlers(v_id, case when v_anon then null else v_me end, 'concern.new', 'New concern: ',
                           ' Acknowledge it within 2 working days.', 'concern:' || v_id || ':new');
  return query select v_id;
end;
$$;

-- The person's own named reports.
create or replace function rc_mine(p_actor_id uuid)
returns table (
  id uuid, kind concern_kind, status concern_status, received_at timestamptz, outcome_by date,
  last_message_at timestamptz, from_handlers integer
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  return query
  select c.id, c.kind, c.status, c.received_at, c.outcome_by,
         (select max(m.created_at) from concern_messages m where m.concern_id = c.id and not m.internal),
         (select count(*)::int from concern_messages m
          where m.concern_id = c.id and not m.internal and not m.from_reporter)
  from concerns c
  where c.reporter_id = app_actor_employee(p_actor_id) and not c.anonymous
  order by c.status = 'closed', c.received_at desc;
end;
$$;

-- A case for its reporter, by id (named) or code (anonymous).
create or replace function rc_case(p_actor_id uuid, p_id uuid, p_code text)
returns table (found boolean, data jsonb)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_id uuid := rc_reporter_case(p_actor_id, p_id, p_code);
begin
  if v_id is null then
    return query select false, null::jsonb;
    return;
  end if;
  perform notify_done('concern:' || v_id || ':reply');
  return query select true, rc_reporter_view(v_id);
end;
$$;

-- The reporter writes to the handlers.
create or replace function rc_reply(p_actor_id uuid, p_id uuid, p_code text, p_body text)
returns table (ok boolean, message_id uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_id   uuid := rc_reporter_case(p_actor_id, p_id, p_code);
  v_body text := btrim(coalesce(p_body, ''));
  v_msg  uuid;
begin
  if v_id is null then
    return query select false, null::uuid;
    return;
  end if;
  if char_length(v_body) < 1 or char_length(v_body) > 5000 then
    raise exception 'invalid_body' using errcode = 'AT422';
  end if;
  if (select c.status from concerns c where c.id = v_id) = 'closed' then
    raise exception 'closed' using errcode = 'AT422';
  end if;
  insert into concern_messages (concern_id, from_reporter, body)
  values (v_id, true, v_body) returning concern_messages.id into v_msg;
  update concerns c set status = 'investigating' where c.id = v_id and c.status = 'waiting';
  perform rc_tell_handlers(v_id, case when p_code is null then app_actor_employee(p_actor_id) end,
                           'concern.reply', 'The reporter wrote on a concern: ', '.',
                           'concern:' || v_id || ':reporter:' || v_msg);
  return query select true, v_msg;
end;
$$;

-- Starts a file for the reporter's case (optionally with one of their messages). The app makes
-- the key under concerns/ and then uploads; rc_file_ready marks it done.
create or replace function rc_file_add(
  p_actor_id     uuid,
  p_id           uuid,
  p_code         text,
  p_message_id   uuid,
  p_key          text,
  p_name         text,
  p_size         integer,
  p_content_type text
)
returns table (ok boolean, file_id uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_id   uuid := rc_reporter_case(p_actor_id, p_id, p_code);
  v_file uuid;
begin
  if v_id is null then
    return query select false, null::uuid;
    return;
  end if;
  if (select c.status from concerns c where c.id = v_id) = 'closed' then
    raise exception 'closed' using errcode = 'AT422';
  end if;
  if p_key !~ '^concerns/[0-9a-f-]{36}\.[a-z0-9]{2,5}$' or p_size is null or p_size < 1
     or p_size > 20 * 1024 * 1024 then
    raise exception 'invalid_file' using errcode = 'AT422';
  end if;
  if p_message_id is not null and not exists (
       select 1 from concern_messages m
       where m.id = p_message_id and m.concern_id = v_id and m.from_reporter) then
    raise exception 'invalid_file' using errcode = 'AT422';
  end if;
  if (select count(*) from concern_files f where f.concern_id = v_id and f.from_reporter) >= 10 then
    raise exception 'too_many_files' using errcode = 'AT422';
  end if;
  insert into concern_files (concern_id, message_id, from_reporter, storage_key, file_name, size_bytes,
                             content_type)
  values (v_id, p_message_id, true, p_key,
          left(coalesce(nullif(regexp_replace(btrim(coalesce(p_name, '')), '[\\/\x00-\x1f]', '_', 'g'), ''), 'file'), 120),
          p_size, p_content_type)
  returning concern_files.id into v_file;
  return query select true, v_file;
end;
$$;

create or replace function rc_file_ready(p_actor_id uuid, p_id uuid, p_code text, p_file_id uuid)
returns table (ok boolean)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_id uuid := rc_reporter_case(p_actor_id, p_id, p_code);
begin
  if v_id is null then
    return query select false;
    return;
  end if;
  update concern_files f set ready = true
  where f.id = p_file_id and f.concern_id = v_id and f.from_reporter;
  if not found then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  return query select true;
end;
$$;

-- A file of the reporter's case, to download.
create or replace function rc_file(p_actor_id uuid, p_id uuid, p_code text, p_file_id uuid)
returns table (ok boolean, storage_key text, file_name text, content_type text)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_id uuid := rc_reporter_case(p_actor_id, p_id, p_code);
begin
  if v_id is null then
    return query select false, null::text, null::text, null::text;
    return;
  end if;
  return query
  select true, f.storage_key, f.file_name, f.content_type
  from concern_files f where f.id = p_file_id and f.concern_id = v_id and f.ready;
  if not found then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
end;
$$;
