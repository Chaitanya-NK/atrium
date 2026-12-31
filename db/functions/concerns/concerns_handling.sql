-- Report a concern: the handlers' side. A handler sees the kinds their role handles; the CEO
-- (concern.escalated) sees a case once it has missed a deadline. Nobody handles a named case
-- they reported themselves.

-- Whether the person may handle this case.
create or replace function rc_can_handle(p_actor_id uuid, p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from concerns c
    where c.id = p_id
      and c.reporter_id is distinct from app_actor_employee(p_actor_id)
      and (app_permission_scope(p_actor_id, rc_permission(c.kind)) = 'all'
           or (c.escalated_at is not null and app_permission_scope(p_actor_id, 'concern.escalated') = 'all')));
$$;
revoke execute on function rc_can_handle(uuid, uuid) from public, app_exec;

-- A short reference for handlers. It says nothing about the reporter's case code.
create or replace function rc_ref(p_id uuid)
returns text
language sql
immutable
set search_path = public, pg_temp
as $$
  select 'C-' || upper(substr(replace(p_id::text, '-', ''), 1, 6));
$$;
revoke execute on function rc_ref(uuid) from public, app_exec;

-- Where a case stands against its deadlines: 'ack' (to acknowledge), 'outcome', or 'done', and
-- whether that's late.
create or replace function rc_due(p_status concern_status, p_ack date, p_outcome date, p_today date,
                                  out what text, out due date, out late boolean)
language sql
immutable
set search_path = public, pg_temp
as $$
  select case when p_status = 'closed' then 'done' when p_status = 'new' then 'ack' else 'outcome' end,
         case when p_status = 'closed' then null when p_status = 'new' then p_ack else p_outcome end,
         case when p_status = 'closed' then false when p_status = 'new' then p_ack < p_today
              else p_outcome < p_today end;
$$;
revoke execute on function rc_due(concern_status, date, date, date) from public, app_exec;

create or replace function rc_today()
returns date
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select (now() at time zone (select a.time_zone from attendance_policy a))::date;
$$;
revoke execute on function rc_today() from public, app_exec;

-- The cases the person handles. p_tab: 'open', 'waiting' (not acknowledged yet) or 'closed'.
create or replace function rc_inbox(p_actor_id uuid, p_tab text)
returns table (
  id uuid, ref text, kind concern_kind, anonymous boolean, reporter text, received_at timestamptz,
  status concern_status, due_what text, due date, late boolean, handler text, escalated boolean
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_today date := rc_today();
begin
  perform app_require_actor(p_actor_id);
  return query
  select c.id, rc_ref(c.id), c.kind, c.anonymous, ur.name, c.received_at, c.status,
         d.what, d.due, d.late, uh.name, c.escalated_at is not null
  from concerns c
  cross join lateral rc_due(c.status, c.acknowledge_by, c.outcome_by, v_today) d
  left join employees er on er.id = c.reporter_id
  left join users ur on ur.id = er.user_id
  left join employees eh on eh.id = c.handler_id
  left join users uh on uh.id = eh.user_id
  where rc_can_handle(p_actor_id, c.id)
    and case coalesce(p_tab, 'open') when 'closed' then c.status = 'closed'
                                     when 'waiting' then c.status = 'new'
                                     else c.status <> 'closed' end
  order by d.late desc, d.due nulls last, c.received_at desc;
end;
$$;

-- The inbox's counts, and the sidebar's: cases waiting to be acknowledged.
create or replace function rc_inbox_counts(p_actor_id uuid)
returns table (open integer, waiting integer, late integer, closed_quarter integer, close_days numeric)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_today date := rc_today();
begin
  perform app_require_actor(p_actor_id);
  return query
  select count(*) filter (where c.status <> 'closed')::int,
         count(*) filter (where c.status = 'new')::int,
         count(*) filter (where (rc_due(c.status, c.acknowledge_by, c.outcome_by, v_today)).late)::int,
         count(*) filter (where c.status = 'closed' and c.closed_at >= date_trunc('quarter', v_today::timestamp))::int,
         round(avg(extract(epoch from c.closed_at - c.received_at) / 86400)
               filter (where c.status = 'closed' and c.closed_at >= date_trunc('quarter', v_today::timestamp)), 1)
  from concerns c
  where rc_can_handle(p_actor_id, c.id);
end;
$$;

-- A case for its handlers: everything, internal notes and who wrote what included. Opening it
-- marks the person's own notifications about it read; they're done for everyone only when a
-- handler acts (acknowledges, replies, closes).
create or replace function rc_handler_case(p_actor_id uuid, p_id uuid)
returns table (data jsonb)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_today date := rc_today();
begin
  perform app_require_actor(p_actor_id);
  if not rc_can_handle(p_actor_id, p_id) then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  update notifications n set read_at = coalesce(n.read_at, clock_timestamp())
  where n.user_id = p_actor_id and n.ref like 'concern:' || p_id || ':%' and n.read_at is null;
  return query
  select jsonb_build_object(
    'id', c.id, 'ref', rc_ref(c.id), 'kind', c.kind, 'anonymous', c.anonymous,
    'reporter', (select u.name from employees e join users u on u.id = e.user_id where e.id = c.reporter_id),
    'status', c.status, 'body', c.body, 'happenedOn', c.happened_on, 'place', c.place, 'people', c.people,
    'receivedAt', c.received_at, 'acknowledgedAt', c.acknowledged_at, 'acknowledgeBy', c.acknowledge_by,
    'outcomeBy', c.outcome_by, 'escalatedAt', c.escalated_at, 'closedAt', c.closed_at,
    'outcome', c.outcome, 'closingNote', c.closing_note,
    'late', (rc_due(c.status, c.acknowledge_by, c.outcome_by, v_today)).late,
    'handlerId', c.handler_id,
    'handlers', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'name', u.name) order by u.name)
                          from rc_handler_ids(c.kind) h join employees e on e.id = h join users u on u.id = e.user_id
                          where h is distinct from c.reporter_id), '[]'),
    'files', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'name', f.file_name, 'size', f.size_bytes)
                                        order by f.created_at)
                       from concern_files f where f.concern_id = c.id and f.message_id is null and f.ready), '[]'),
    'messages', coalesce((select jsonb_agg(jsonb_build_object(
                            'id', m.id, 'fromReporter', m.from_reporter, 'internal', m.internal,
                            'author', (select u.name from employees e join users u on u.id = e.user_id where e.id = m.handler_id),
                            'body', m.body, 'at', m.created_at,
                            'files', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'name', f.file_name,
                                                                                   'size', f.size_bytes) order by f.created_at)
                                               from concern_files f where f.message_id = m.id and f.ready), '[]'))
                            order by m.created_at)
                          from concern_messages m where m.concern_id = c.id), '[]'))
  from concerns c where c.id = p_id;
end;
$$;

-- Tells a named reporter something about their case. Anonymous reporters can't be told: they
-- see it next time they open the case.
create or replace function rc_tell_reporter(p_id uuid, p_type text, p_lead text, p_bold text, p_rest text,
                                            p_ref text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_to uuid := (select c.reporter_id from concerns c where c.id = p_id and not c.anonymous);
begin
  if v_to is not null then
    perform notify_employee(v_to, 'people', p_type, p_lead, p_bold, p_rest, '/concerns/' || p_id, p_ref, false, true);
  end if;
end;
$$;
revoke execute on function rc_tell_reporter(uuid, text, text, text, text, text) from public, app_exec;

-- Acknowledges a new case (the first thing a handler does), taking it if nobody has.
create or replace function rc_acknowledge(p_id uuid, p_handler uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update concerns c
  set status = 'acknowledged', acknowledged_at = now(), handler_id = coalesce(c.handler_id, p_handler)
  where c.id = p_id and c.status = 'new';
  if found then
    perform notify_done('concern:' || p_id || ':new');
    perform rc_tell_reporter(p_id, 'concern.acknowledged', 'Your concern was ', 'acknowledged',
                             '. They''ll tell you the outcome here.', 'concern:' || p_id || ':ack');
  end if;
end;
$$;
revoke execute on function rc_acknowledge(uuid, uuid) from public, app_exec;

-- Changes status or handler. p: {status?: acknowledged|investigating|waiting, handlerId?}.
create or replace function rc_update(p_actor_id uuid, p_id uuid, p jsonb)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_me      uuid := app_actor_employee(p_actor_id);
  v_c       concerns;
  v_status  concern_status;
  v_handler uuid := nullif(p ->> 'handlerId', '')::uuid;
begin
  perform app_require_actor(p_actor_id);
  if not rc_can_handle(p_actor_id, p_id) then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  select * into v_c from concerns c where c.id = p_id for update;
  if v_c.status = 'closed' then
    raise exception 'closed' using errcode = 'AT422';
  end if;
  if p ? 'handlerId' then
    if v_handler is not null and (v_handler = v_c.reporter_id
       or not exists (select 1 from rc_handler_ids(v_c.kind) h where h = v_handler)) then
      raise exception 'invalid_handler' using errcode = 'AT422';
    end if;
    update concerns c set handler_id = v_handler where c.id = p_id;
  end if;
  if p ? 'status' then
    begin
      v_status := (p ->> 'status')::concern_status;
    exception when invalid_text_representation then
      raise exception 'invalid_status' using errcode = 'AT422';
    end;
    if v_status not in ('acknowledged', 'investigating', 'waiting') then
      raise exception 'invalid_status' using errcode = 'AT422';
    end if;
    perform rc_acknowledge(p_id, v_me);
    update concerns c set status = v_status where c.id = p_id;
    if v_status = 'waiting' then
      perform rc_tell_reporter(p_id, 'concern.waiting', 'Your concern is ', 'waiting for your reply',
                               '.', 'concern:' || p_id || ':reply');
    end if;
  end if;
end;
$$;

-- A handler writes: to the reporter, or an internal note for the other handlers. Writing to the
-- reporter acknowledges a new case.
create or replace function rc_handler_message(p_actor_id uuid, p_id uuid, p_body text, p_internal boolean)
returns table (message_id uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me   uuid := app_actor_employee(p_actor_id);
  v_body text := btrim(coalesce(p_body, ''));
  v_msg  uuid;
begin
  perform app_require_actor(p_actor_id);
  if not rc_can_handle(p_actor_id, p_id) then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  if char_length(v_body) < 1 or char_length(v_body) > 5000 then
    raise exception 'invalid_body' using errcode = 'AT422';
  end if;
  if (select c.status from concerns c where c.id = p_id) = 'closed' then
    raise exception 'closed' using errcode = 'AT422';
  end if;
  insert into concern_messages (concern_id, from_reporter, handler_id, internal, body)
  values (p_id, false, v_me, coalesce(p_internal, false), v_body)
  returning concern_messages.id into v_msg;
  if not coalesce(p_internal, false) then
    perform rc_acknowledge(p_id, v_me);
    -- Answered: the reporter's messages no longer need anyone.
    perform notify_done(n.ref) from (select distinct ref from notifications
                                     where ref like 'concern:' || p_id || ':reporter:%') n;
    perform rc_tell_reporter(p_id, 'concern.reply', 'New reply on ', 'your concern', '.',
                             'concern:' || p_id || ':reply');
  end if;
  return query select v_msg;
end;
$$;

-- Closes a case with an outcome and what to tell the reporter.
create or replace function rc_close(p_actor_id uuid, p_id uuid, p_outcome text, p_note text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_outcome concern_outcome;
  v_note    text := btrim(coalesce(p_note, ''));
begin
  perform app_require_actor(p_actor_id);
  if not rc_can_handle(p_actor_id, p_id) then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  begin
    v_outcome := p_outcome::concern_outcome;
  exception when invalid_text_representation then
    raise exception 'invalid_outcome' using errcode = 'AT422';
  end;
  if v_outcome is null then
    raise exception 'invalid_outcome' using errcode = 'AT422';
  end if;
  if char_length(v_note) < 10 or char_length(v_note) > 4000 then
    raise exception 'invalid_note' using errcode = 'AT422';
  end if;
  update concerns c
  set status = 'closed', closed_at = now(), outcome = v_outcome, closing_note = v_note,
      acknowledged_at = coalesce(c.acknowledged_at, now()),
      handler_id = coalesce(c.handler_id, app_actor_employee(p_actor_id))
  where c.id = p_id and c.status <> 'closed';
  if not found then
    raise exception 'closed' using errcode = 'AT422';
  end if;
  perform notify_done(n.ref) from (select distinct ref from notifications
                                   where ref like 'concern:' || p_id || ':%') n;
  perform rc_tell_reporter(p_id, 'concern.closed', 'Your concern is ', 'closed',
                           '. See the outcome.', 'concern:' || p_id || ':closed');
end;
$$;

-- A file of a case the person handles.
create or replace function rc_handler_file(p_actor_id uuid, p_file_id uuid)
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
  select f.storage_key, f.file_name, f.content_type
  from concern_files f
  where f.id = p_file_id and f.ready and rc_can_handle(p_actor_id, f.concern_id);
  if not found then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
end;
$$;

-- Daily: cases past a deadline go to the CEO (once), with their handlers told; files whose upload
-- never finished are dropped (their keys come back, to delete from storage); old code misses go.
create or replace function job_concerns_run(p_now timestamptz)
returns table (escalated integer, dropped_keys text[])
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_today date := (coalesce(p_now, now()) at time zone (select a.time_zone from attendance_policy a))::date;
  v_c     record;
  v_to    uuid;
  v_count integer := 0;
  v_keys  text[];
begin
  for v_c in
    select c.id, c.kind, c.status from concerns c
    where c.escalated_at is null and c.status <> 'closed'
      and (rc_due(c.status, c.acknowledge_by, c.outcome_by, v_today)).late
    for update of c skip locked
  loop
    update concerns c set escalated_at = coalesce(p_now, now()) where c.id = v_c.id;
    for v_to in
      select e.id from users u join employees e on e.user_id = u.id
      where u.status = 'active' and exists (
        select 1 from user_roles ur join role_permissions rp on rp.role_id = ur.role_id
        join permissions p on p.id = rp.permission_id
        where ur.user_id = u.id and p.key = 'concern.escalated' and rp.scope = 'all')
      union
      select h from rc_handler_ids(v_c.kind) h
    loop
      perform notify_employee(v_to, 'people', 'concern.escalated', 'A concern missed its deadline: ',
                              rc_ref(v_c.id),
                              case when v_c.status = 'new' then ' wasn''t acknowledged in time.'
                                   else ' has no outcome yet.' end || ' It''s with the CEO now.',
                              '/concerns/manage/' || v_c.id, 'concern:' || v_c.id || ':escalated', true, true);
    end loop;
    v_count := v_count + 1;
  end loop;

  with gone as (
    delete from concern_files f
    where not f.ready and f.created_at < coalesce(p_now, now()) - interval '1 day'
    returning f.storage_key
  )
  select coalesce(array_agg(g.storage_key), '{}') into v_keys from gone g;
  delete from concern_code_misses m where m.at < coalesce(p_now, now()) - interval '1 day';
  return query select v_count, v_keys;
end;
$$;

-- The report: counts only, for HR and the CEO. Any count from 1 to 2 comes back as null with
-- few = true, so nobody can be picked out. p_year: the calendar year.
create or replace function rc_stats(p_actor_id uuid, p_year integer)
returns table (data jsonb)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  if app_permission_scope(p_actor_id, 'concern.report') is distinct from 'all' then
    raise exception 'forbidden' using errcode = 'AT403';
  end if;
  return query
  with y as (
    select c.*, extract(quarter from c.received_at at time zone 'Asia/Kolkata')::int as q
    from concerns c
    where extract(year from c.received_at at time zone 'Asia/Kolkata') = p_year
  )
  select jsonb_build_object(
    'received', (select count(*) from y),
    'anonymous', (select count(*) from y where y.anonymous),
    'ackInTime', (select round(100.0 * count(*) filter (where y.acknowledged_at::date <= y.acknowledge_by)
                               / nullif(count(*) filter (where y.acknowledged_at is not null), 0))
                  from y),
    'ackDays', (select round(avg(extract(epoch from y.acknowledged_at - y.received_at) / 86400)::numeric, 1)
                from y where y.acknowledged_at is not null),
    'closeDays', (select round(avg(extract(epoch from y.closed_at - y.received_at) / 86400)::numeric, 0)
                  from y where y.closed_at is not null),
    'closeDaysHarassment', (select case when count(*) >= 3
                                        then round(avg(extract(epoch from y.closed_at - y.received_at) / 86400)::numeric, 0) end
                            from y where y.closed_at is not null and y.kind = 'harassment'),
    'escalated', (select count(*) from y where y.escalated_at is not null),
    'byQuarter', (select jsonb_agg(jsonb_build_object(
                    'quarter', q.q,
                    'kinds', (select jsonb_object_agg(k.kind, case when n.c between 1 and 2 then null else n.c end)
                              from unnest(enum_range(null::concern_kind)) k(kind)
                              cross join lateral (select count(*)::int as c from y where y.q = q.q and y.kind = k.kind) n),
                    'few', (select coalesce(jsonb_agg(k.kind), '[]'::jsonb)
                            from unnest(enum_range(null::concern_kind)) k(kind)
                            where (select count(*) from y where y.q = q.q and y.kind = k.kind) between 1 and 2))
                    order by q.q)
                  from generate_series(1, 4) q(q)),
    'outcomes', (select jsonb_object_agg(o.key, case when o.c between 1 and 2 then null else o.c end)
                 from (select x.key, (select count(*)::int from y
                                       where case when x.key = 'open' then y.status <> 'closed'
                                                  else y.outcome::text = x.key end) as c
                       from unnest(array['upheld', 'informal', 'not_upheld', 'withdrawn', 'open']) x(key)) o)
  );
end;
$$;
