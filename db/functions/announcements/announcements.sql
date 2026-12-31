-- Announcements: news from HR, the CEO and admins (announcement.manage) to everyone or to
-- chosen departments, offices and teams. Everyone else sees only published ones meant for them.

create or replace function ann_can_manage(p_actor_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select app_permission_scope(p_actor_id, 'announcement.manage') is not null;
$$;
revoke execute on function ann_can_manage(uuid) from public, app_exec;

-- May this person pick an audience (see the groups and how many people they reach)? Whoever
-- writes something with an audience: announcements, surveys and knowledge base entries.
create or replace function audience_can_pick(p_actor_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  return ann_can_manage(p_actor_id)
      or app_permission_scope(p_actor_id, 'survey.manage') is not null
      or app_permission_scope(p_actor_id, 'knowledge.manage') is not null
      or exists (select 1 from unnest(array['helpdesk.it', 'helpdesk.hr', 'helpdesk.finance',
                                            'helpdesk.facilities']) k
                 where app_permission_scope(p_actor_id, k) is not distinct from 'all');
end;
$$;
revoke execute on function audience_can_pick(uuid) from public, app_exec;

-- Is this employee in the announcement's audience?
create or replace function ann_for(p_announcement_id uuid, p_employee_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select a.audience_all or exists (
    select 1 from announcement_audience x join employees e on e.id = p_employee_id
    where x.announcement_id = a.id
      and ((x.kind = 'department' and x.ref_id = e.department_id)
        or (x.kind = 'location' and x.ref_id = e.location_id)
        or (x.kind = 'team' and x.ref_id = e.team_id)))
  from announcements a where a.id = p_announcement_id;
$$;
revoke execute on function ann_for(uuid, uuid) from public, app_exec;

-- Everyone it reaches who can be told: working here, able to sign in, and not its author.
create or replace function ann_recipients(p_announcement_id uuid)
returns table (employee_id uuid, user_id uuid)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select e.id, e.user_id from employees e join users u on u.id = e.user_id
  where e.status in ('active', 'notice_period') and e.archived_at is null and u.status = 'active'
    and ann_for(p_announcement_id, e.id)
    -- Whoever posted it has read it.
    and e.id <> (select a.created_by from announcements a where a.id = p_announcement_id);
$$;
revoke execute on function ann_recipients(uuid) from public, app_exec;

-- The audience as names: [{kind, id, name}].
create or replace function ann_audience_json(p_announcement_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(jsonb_agg(jsonb_build_object('kind', x.kind, 'id', x.ref_id,
           'name', coalesce(d.name, l.name, t.name)) order by x.kind, coalesce(d.name, l.name, t.name)),
           '[]'::jsonb)
  from announcement_audience x
  left join departments d on x.kind = 'department' and d.id = x.ref_id
  left join locations l   on x.kind = 'location' and l.id = x.ref_id
  left join teams t       on x.kind = 'team' and t.id = x.ref_id
  where x.announcement_id = p_announcement_id;
$$;
revoke execute on function ann_audience_json(uuid) from public, app_exec;

-- The list. p_filter: current (default), confirm (still to confirm), unread, past, all (managers:
-- every announcement, drafts and scheduled too).
create or replace function ann_list(p_actor_id uuid, p_filter text)
returns table (
  id uuid, title text, body text, author text, author_id uuid, publish_at timestamptz,
  ends_on date, pinned boolean, needs_ack boolean, email_all boolean, audience_all boolean,
  audience jsonb, draft boolean, scheduled boolean, past boolean, for_me boolean,
  opened_at timestamptz, confirmed_at timestamptz,
  reach integer, opened integer, confirmed integer
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me     uuid := app_actor_employee(p_actor_id);
  v_manage boolean := ann_can_manage(p_actor_id);
  v_today  date := att_local_today();
  v_filter text := coalesce(p_filter, 'current');
begin
  perform app_require_actor(p_actor_id);
  if v_filter not in ('current', 'confirm', 'unread', 'past', 'all') then
    raise exception 'invalid_filter' using errcode = 'AT422';
  end if;

  return query
  with base as (
    select a.*, u.name as author_name,
           not a.draft and a.publish_at <= now() as published,
           a.ends_on is not null and a.ends_on < v_today as is_past,
           ann_for(a.id, v_me) as mine
    from announcements a
    join employees ae on ae.id = a.created_by
    join users u on u.id = ae.user_id
  )
  select b.id, b.title, b.body, b.author_name, b.created_by, b.publish_at, b.ends_on, b.pinned,
         b.needs_ack, b.email_all, b.audience_all, ann_audience_json(b.id), b.draft,
         not b.draft and not b.published, b.is_past, b.mine,
         coalesce(r.opened_at, case when b.created_by = v_me then b.publish_at end),
         coalesce(r.confirmed_at, case when b.created_by = v_me and b.needs_ack then b.publish_at end),
         case when v_manage then (select count(*)::int from ann_recipients(b.id)) end,
         case when v_manage then (select count(*)::int from announcement_reads x
                                  where x.announcement_id = b.id and x.opened_at is not null) end,
         case when v_manage then (select count(*)::int from announcement_reads x
                                  where x.announcement_id = b.id and x.confirmed_at is not null) end
  from base b
  left join announcement_reads r on r.announcement_id = b.id and r.employee_id = v_me
  where (
      (b.published and b.mine)
      or (v_manage and (b.published or v_filter in ('current', 'all')))
    )
    and case v_filter
          when 'current' then not b.is_past
          when 'confirm' then b.published and b.mine and b.needs_ack and r.confirmed_at is null
                              and b.created_by <> v_me and not b.is_past
          when 'unread' then b.published and b.mine and r.opened_at is null
                             and b.created_by <> v_me and not b.is_past
          when 'past' then b.published and b.is_past
          else true
        end
  order by b.draft desc, (not b.draft and not b.published) desc,
           (b.published and b.mine and b.needs_ack and r.confirmed_at is null
            and b.created_by <> v_me) desc,
           b.pinned desc, b.publish_at desc;
end;
$$;

-- Opened: counts as read.
create or replace function ann_open(p_actor_id uuid, p_announcement_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_me uuid := app_actor_employee(p_actor_id);
begin
  perform app_require_actor(p_actor_id);
  if v_me is null or not exists (select 1 from announcements a
                                 where a.id = p_announcement_id and not a.draft
                                   and a.publish_at <= now()) then
    return;
  end if;
  if not ann_for(p_announcement_id, v_me) then
    return;
  end if;
  insert into announcement_reads (announcement_id, employee_id, opened_at)
  values (p_announcement_id, v_me, now())
  on conflict (announcement_id, employee_id) do update
  set opened_at = coalesce(announcement_reads.opened_at, excluded.opened_at);
end;
$$;

-- "Got it": confirmed (and read), and the bell's "Needs you" for it is done.
create or replace function ann_confirm(p_actor_id uuid, p_announcement_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_me uuid := app_actor_employee(p_actor_id);
begin
  perform app_require_actor(p_actor_id);
  if v_me is null or not exists (select 1 from announcements a
                                 where a.id = p_announcement_id and not a.draft
                                   and a.publish_at <= now() and a.needs_ack)
     or not ann_for(p_announcement_id, v_me) then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  insert into announcement_reads (announcement_id, employee_id, opened_at, confirmed_at)
  values (p_announcement_id, v_me, now(), now())
  on conflict (announcement_id, employee_id) do update
  set opened_at = coalesce(announcement_reads.opened_at, now()),
      confirmed_at = coalesce(announcement_reads.confirmed_at, now());
  perform notify_done('announcement:' || p_announcement_id || ':' || p_actor_id);
end;
$$;

-- The ✕ on Home's banner (only for one that doesn't ask for a confirmation).
create or replace function ann_close_banner(p_actor_id uuid, p_announcement_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_me uuid := app_actor_employee(p_actor_id);
begin
  perform app_require_actor(p_actor_id);
  if v_me is null then
    return;
  end if;
  insert into announcement_reads (announcement_id, employee_id, banner_closed_at)
  select a.id, v_me, now() from announcements a where a.id = p_announcement_id and not a.needs_ack
  on conflict (announcement_id, employee_id) do update set banner_closed_at = now();
end;
$$;

-- Home's banner: the newest pinned, current one meant for me that I haven't confirmed or closed.
create or replace function ann_banner(p_actor_id uuid)
returns table (id uuid, title text, body text, author text, needs_ack boolean)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me    uuid := app_actor_employee(p_actor_id);
  v_today date := att_local_today();
begin
  perform app_require_actor(p_actor_id);
  return query
  select a.id, a.title, a.body, u.name, a.needs_ack
  from announcements a
  join employees ae on ae.id = a.created_by
  join users u on u.id = ae.user_id
  left join announcement_reads r on r.announcement_id = a.id and r.employee_id = v_me
  where a.pinned and not a.draft and a.publish_at <= now()
    and (a.ends_on is null or a.ends_on >= v_today)
    and ann_for(a.id, v_me) and a.created_by <> v_me
    and (case when a.needs_ack then r.confirmed_at is null else r.banner_closed_at is null end)
  order by a.publish_at desc
  limit 1;
end;
$$;

-- Departments, offices and teams to choose from, with how many people each reaches.
create or replace function ann_audience_options(p_actor_id uuid)
returns table (kind text, id uuid, name text, people integer)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  if not audience_can_pick(p_actor_id) then
    raise exception 'forbidden' using errcode = 'AT403';
  end if;
  return query
  with staff as (
    select e.* from employees e where e.status in ('active', 'notice_period') and e.archived_at is null
  )
  select 'department'::text, d.id, d.name, (select count(*)::int from staff s where s.department_id = d.id)
  from departments d
  union all
  select 'location', l.id, l.name, (select count(*)::int from staff s where s.location_id = l.id)
  from locations l
  union all
  select 'team', t.id, t.name, (select count(*)::int from staff s where s.team_id = t.id)
  from teams t
  order by 1, 3;
end;
$$;

-- How many people a choice of audience reaches (each person once).
create or replace function ann_reach(p_actor_id uuid, p_all boolean, p_audience jsonb)
returns table (people integer)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  if not audience_can_pick(p_actor_id) then
    raise exception 'forbidden' using errcode = 'AT403';
  end if;
  return query
  select count(*)::int from employees e
  where e.status in ('active', 'notice_period') and e.archived_at is null
    and (p_all or exists (
      select 1 from jsonb_to_recordset(coalesce(p_audience, '[]'::jsonb)) as x(kind text, id uuid)
      where (x.kind = 'department' and x.id = e.department_id)
         or (x.kind = 'location' and x.id = e.location_id)
         or (x.kind = 'team' and x.id = e.team_id)));
end;
$$;

-- Creates (p_id null) or changes an announcement. p_audience: [{kind, id}] when not for everyone.
-- Once it has gone out, its audience and timing stay as they were: the people told were told.
create or replace function ann_save(
  p_actor_id   uuid,
  p_id         uuid,
  p_title      text,
  p_body       text,
  p_all        boolean,
  p_audience   jsonb,
  p_publish_at timestamptz,
  p_ends_on    date,
  p_pinned     boolean,
  p_needs_ack  boolean,
  p_email_all  boolean,
  p_draft      boolean
)
returns table (id uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me    uuid := app_actor_employee(p_actor_id);
  v_old   announcements;
  v_id    uuid;
  v_at    timestamptz := coalesce(p_publish_at, now());
  v_title text := btrim(coalesce(p_title, ''));
  v_body  text := btrim(coalesce(p_body, ''));
  v_aud   jsonb := case when p_all then '[]'::jsonb else coalesce(p_audience, '[]'::jsonb) end;
begin
  perform app_require_actor(p_actor_id);
  if not ann_can_manage(p_actor_id) then
    raise exception 'forbidden' using errcode = 'AT403';
  end if;
  if char_length(v_title) = 0 or char_length(v_title) > 120 then
    raise exception 'invalid_title' using errcode = 'AT422';
  end if;
  if char_length(v_body) = 0 or char_length(v_body) > 5000 then
    raise exception 'invalid_body' using errcode = 'AT422';
  end if;
  if not p_all and jsonb_array_length(v_aud) = 0 then
    raise exception 'no_audience' using errcode = 'AT422';
  end if;
  if jsonb_array_length(v_aud) > 50 or exists (
       select 1 from jsonb_to_recordset(v_aud) as x(kind text, id uuid)
       where x.kind is null or x.id is null
          or (x.kind = 'department' and not exists (select 1 from departments d where d.id = x.id))
          or (x.kind = 'location' and not exists (select 1 from locations l where l.id = x.id))
          or (x.kind = 'team' and not exists (select 1 from teams t where t.id = x.id))
          or x.kind not in ('department', 'location', 'team')) then
    raise exception 'invalid_audience' using errcode = 'AT422';
  end if;
  if p_ends_on is not null and p_ends_on < (v_at at time zone 'Asia/Kolkata')::date then
    raise exception 'ends_before_publish' using errcode = 'AT422';
  end if;

  if p_id is null then
    insert into announcements (title, body, created_by, draft, publish_at, ends_on, audience_all,
                               pinned, needs_ack, email_all)
    values (v_title, v_body, v_me, coalesce(p_draft, false), v_at, p_ends_on, p_all,
            coalesce(p_pinned, false), coalesce(p_needs_ack, false), coalesce(p_email_all, false))
    returning announcements.id into v_id;
  else
    select * into v_old from announcements a where a.id = p_id for update;
    if v_old.id is null then
      raise exception 'not_found' using errcode = 'AT422';
    end if;
    v_id := p_id;
    if v_old.sent_at is not null then
      -- Gone out: words, end date and the banner can change; who and when can't.
      update announcements a
      set title = v_title, body = v_body, ends_on = p_ends_on, pinned = coalesce(p_pinned, false),
          updated_at = now()
      where a.id = p_id;
      return query select v_id;
      return;
    end if;
    update announcements a
    set title = v_title, body = v_body, draft = coalesce(p_draft, false), publish_at = v_at,
        ends_on = p_ends_on, audience_all = p_all, pinned = coalesce(p_pinned, false),
        needs_ack = coalesce(p_needs_ack, false), email_all = coalesce(p_email_all, false),
        updated_at = now()
    where a.id = p_id;
  end if;

  delete from announcement_audience x where x.announcement_id = v_id;
  insert into announcement_audience (announcement_id, kind, ref_id)
  select distinct v_id, x.kind, x.id from jsonb_to_recordset(v_aud) as x(kind text, id uuid);

  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (p_actor_id, case when p_id is null then 'announcement.created' else 'announcement.updated' end,
          'announcement', v_id, jsonb_build_object('draft', coalesce(p_draft, false)));
  return query select v_id;
end;
$$;

create or replace function ann_delete(p_actor_id uuid, p_announcement_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform app_require_actor(p_actor_id);
  if not ann_can_manage(p_actor_id) then
    raise exception 'forbidden' using errcode = 'AT403';
  end if;
  -- Its notifications go with it: they would point at nothing.
  delete from notifications n where n.ref like 'announcement:' || p_announcement_id || ':%';
  delete from announcements a where a.id = p_announcement_id;
  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (p_actor_id, 'announcement.deleted', 'announcement', p_announcement_id, '{}'::jsonb);
end;
$$;

-- Who hasn't confirmed (or, for one without confirmations, hasn't opened) it yet.
create or replace function ann_waiting_people(p_actor_id uuid, p_announcement_id uuid)
returns table (employee_id uuid, name text, department text, opened boolean)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_ack boolean;
begin
  perform app_require_actor(p_actor_id);
  if not ann_can_manage(p_actor_id) then
    raise exception 'forbidden' using errcode = 'AT403';
  end if;
  select a.needs_ack into v_ack from announcements a where a.id = p_announcement_id;
  return query
  select e.id, u.name, d.name, r.opened_at is not null
  from ann_recipients(p_announcement_id) rc
  join employees e on e.id = rc.employee_id
  join users u on u.id = e.user_id
  join departments d on d.id = e.department_id
  left join announcement_reads r on r.announcement_id = p_announcement_id and r.employee_id = e.id
  where case when v_ack then r.confirmed_at is null else r.opened_at is null end
  order by d.name, u.name;
end;
$$;

-- Sends what's due: the bell for everyone it reaches (and the email, when the poster asked for
-- it or the person wants these), and a card in Moments when it's for everyone. Each goes once.
create or replace function job_announcements_send()
returns table (sent integer)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_a     announcements;
  v_name  text;
  v_count integer := 0;
begin
  for v_a in
    select * from announcements a
    where not a.draft and a.sent_at is null and a.publish_at <= now()
    order by a.publish_at
    for update skip locked
  loop
    v_name := notify_name(v_a.created_by);
    insert into notifications (user_id, kind, type, lead, bold, rest, link, ref, needs_action,
                               email_state)
    select rc.user_id, 'company', 'announcement.new', '', left(v_name, 200),
           left(case when v_a.needs_ack then ' asks you to read and confirm: ' else ' posted: ' end
                || v_a.title, 400),
           '/announcements?id=' || v_a.id, 'announcement:' || v_a.id || ':' || rc.user_id,
           v_a.needs_ack,
           case when v_a.email_all or notifications_wants_email(rc.user_id, 'company')
                then 'pending'::notification_email_state else 'none' end
    from ann_recipients(v_a.id) rc
    where rc.employee_id <> v_a.created_by;

    if v_a.audience_all and v_a.moment_id is null then
      insert into moments (author_id, body, kind, created_at)
      values (v_a.created_by, left(v_a.title || E'\n\n' || v_a.body, 2000), 'announcement', v_a.publish_at)
      returning id into v_a.moment_id;
    end if;

    update announcements a set sent_at = now(), moment_id = v_a.moment_id where a.id = v_a.id;
    v_count := v_count + 1;
  end loop;
  return query select v_count;
end;
$$;
