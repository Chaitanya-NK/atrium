-- Company events: invites, Going / Maybe / Can't go with a place limit and a waitlist, and
-- photos linked from Moments. Managing them takes announcement.manage, like announcements.

create or replace function ev_for(p_event_id uuid, p_employee_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select v.audience_all or exists (
    select 1 from event_audience x join employees e on e.id = p_employee_id
    where x.event_id = v.id
      and ((x.kind = 'department' and x.ref_id = e.department_id)
        or (x.kind = 'location' and x.ref_id = e.location_id)
        or (x.kind = 'team' and x.ref_id = e.team_id)))
  from events v where v.id = p_event_id;
$$;
revoke execute on function ev_for(uuid, uuid) from public, app_exec;

-- Who has a place: the first `capacity` to say Going (everyone, without a limit).
create or replace function ev_in(p_event_id uuid)
returns table (employee_id uuid, place integer, has_place boolean)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select r.employee_id,
         (row_number() over (order by r.going_since, r.employee_id))::int,
         v.capacity is null
           or row_number() over (order by r.going_since, r.employee_id) <= v.capacity
  from event_rsvps r join events v on v.id = r.event_id
  where r.event_id = p_event_id and r.answer = 'going';
$$;
revoke execute on function ev_in(uuid) from public, app_exec;

create or replace function ev_audience_json(p_event_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(jsonb_agg(jsonb_build_object('kind', x.kind, 'id', x.ref_id,
           'name', coalesce(d.name, l.name, t.name)) order by x.kind, coalesce(d.name, l.name, t.name)),
           '[]'::jsonb)
  from event_audience x
  left join departments d on x.kind = 'department' and d.id = x.ref_id
  left join locations l   on x.kind = 'location' and l.id = x.ref_id
  left join teams t       on x.kind = 'team' and t.id = x.ref_id
  where x.event_id = p_event_id;
$$;
revoke execute on function ev_audience_json(uuid) from public, app_exec;

-- Everyone invited who can be told (not the organiser).
create or replace function ev_invitees(p_event_id uuid)
returns table (employee_id uuid, user_id uuid)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select e.id, e.user_id from employees e join users u on u.id = e.user_id
  where e.status in ('active', 'notice_period') and e.archived_at is null and u.status = 'active'
    and ev_for(p_event_id, e.id)
    and e.id <> (select v.created_by from events v where v.id = p_event_id);
$$;
revoke execute on function ev_invitees(uuid) from public, app_exec;

-- Tells people who answered Going or Maybe (with a place, or waiting) that something changed.
create or replace function ev_tell_answered(p_event_id uuid, p_type text, p_rest text)
returns void
-- plpgsql, not sql: a sql body is checked when it is created, and on a fresh database the
-- notifications functions load after this folder.
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform notify_employee(r.employee_id, 'company', p_type, '', v.title, p_rest,
                          '/events?id=' || v.id, 'event:' || v.id || ':' || p_type, false, true)
  from event_rsvps r join events v on v.id = r.event_id
  where r.event_id = p_event_id and r.answer in ('going', 'maybe');
end;
$$;
revoke execute on function ev_tell_answered(uuid, text, text) from public, app_exec;

-- The list: upcoming (not ended yet) or past. Managers also see events not meant for them.
create or replace function ev_list(p_actor_id uuid, p_when text)
returns table (
  id uuid, title text, about text, starts_at timestamptz, ends_at timestamptz, reply_by date,
  mode event_mode, location_id uuid, location text, venue text, meeting_url text,
  capacity integer, audience_all boolean, audience jsonb, email_all boolean,
  organiser text, organiser_id uuid, cancelled boolean, photos_moment_id uuid, for_me boolean,
  my_answer event_answer, my_note text, my_place integer, has_place boolean,
  going integer, maybe integer, waiting integer
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me     uuid := app_actor_employee(p_actor_id);
  v_manage boolean := app_permission_scope(p_actor_id, 'announcement.manage') is not null;
  v_when   text := coalesce(p_when, 'upcoming');
begin
  perform app_require_actor(p_actor_id);
  if v_when not in ('upcoming', 'past') then
    raise exception 'invalid_filter' using errcode = 'AT422';
  end if;
  return query
  select v.id, v.title, v.about, v.starts_at, v.ends_at, v.reply_by, v.mode, v.location_id,
         l.name, v.venue,
         -- The link is for people with a place, and the organisers.
         case when v_manage or v.created_by = v_me or coalesce(mi.has_place, false)
              then v.meeting_url end,
         v.capacity, v.audience_all, ev_audience_json(v.id), v.email_all,
         ou.name, v.created_by, v.cancelled_at is not null, v.photos_moment_id,
         ev_for(v.id, v_me), r.answer, r.note, mi.place, mi.has_place,
         (select count(*)::int from ev_in(v.id) x where x.has_place),
         (select count(*)::int from event_rsvps x where x.event_id = v.id and x.answer = 'maybe'),
         (select count(*)::int from ev_in(v.id) x where not x.has_place)
  from events v
  join employees oe on oe.id = v.created_by
  join users ou on ou.id = oe.user_id
  left join locations l on l.id = v.location_id
  left join event_rsvps r on r.event_id = v.id and r.employee_id = v_me
  left join lateral (select x.place, x.has_place from ev_in(v.id) x where x.employee_id = v_me) mi on true
  where (ev_for(v.id, v_me) or v_manage)
    and case v_when when 'upcoming' then v.ends_at >= now() else v.ends_at < now() end
  order by case when v_when = 'upcoming' then extract(epoch from v.starts_at)
                else -extract(epoch from v.starts_at) end;
end;
$$;

-- Going / Maybe / Can't go. Going on a full event joins the line; when someone with a place
-- steps back, the first in line gets it and is told.
create or replace function ev_answer(p_actor_id uuid, p_event_id uuid, p_answer event_answer, p_note text)
returns table (has_place boolean, place integer)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me     uuid := app_actor_employee(p_actor_id);
  v_event  events;
  v_before uuid[];
  v_note   text := nullif(btrim(coalesce(p_note, '')), '');
begin
  perform app_require_actor(p_actor_id);
  select * into v_event from events v where v.id = p_event_id for update;
  if v_event.id is null or v_me is null or not ev_for(p_event_id, v_me) then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  if v_event.cancelled_at is not null then
    raise exception 'cancelled' using errcode = 'AT422';
  end if;
  if v_event.ends_at < now() then
    raise exception 'over' using errcode = 'AT422';
  end if;
  if v_event.reply_by is not null and att_local_today() > v_event.reply_by then
    raise exception 'replies_closed' using errcode = 'AT422';
  end if;
  if char_length(v_note) > 300 then
    raise exception 'note_too_long' using errcode = 'AT422';
  end if;

  select coalesce(array_agg(x.employee_id), '{}') into v_before from ev_in(p_event_id) x where x.has_place;

  insert into event_rsvps (event_id, employee_id, answer, note, going_since)
  values (p_event_id, v_me, p_answer, v_note, case when p_answer = 'going' then clock_timestamp() end)
  on conflict (event_id, employee_id) do update
  set answer = excluded.answer, note = excluded.note, answered_at = clock_timestamp(),
      -- Keeps your place in line if you were already Going.
      going_since = case when excluded.answer = 'going'
                         then coalesce(event_rsvps.going_since, clock_timestamp()) end;

  -- Whoever just got a freed place hears about it.
  perform notify_employee(x.employee_id, 'company', 'event.place', 'A place opened up: you''re going to ',
                          v_event.title, '', '/events?id=' || p_event_id,
                          'event:' || p_event_id || ':place', false, true)
  from ev_in(p_event_id) x
  where x.has_place and x.employee_id <> v_me and not (x.employee_id = any (v_before));

  return query
  select coalesce(x.has_place, false), x.place
  from (select 1) one left join ev_in(p_event_id) x on x.employee_id = v_me;
end;
$$;

-- Who answered what (organisers). Everyone else sees only who's going, through ev_going.
create or replace function ev_attendees(p_actor_id uuid, p_event_id uuid)
returns table (employee_id uuid, name text, department text, answer event_answer, note text,
               has_place boolean, place integer)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  if app_permission_scope(p_actor_id, 'announcement.manage') is null
     and not exists (select 1 from events v where v.id = p_event_id
                     and v.created_by = app_actor_employee(p_actor_id)) then
    raise exception 'forbidden' using errcode = 'AT403';
  end if;
  return query
  select e.id, u.name, d.name, r.answer, r.note, x.has_place, x.place
  from event_rsvps r
  join employees e on e.id = r.employee_id
  join users u on u.id = e.user_id
  join departments d on d.id = e.department_id
  left join ev_in(p_event_id) x on x.employee_id = r.employee_id
  where r.event_id = p_event_id
  order by r.answer, x.place nulls last, u.name;
end;
$$;

-- The people going (with a place), for the faces on the event.
create or replace function ev_going(p_actor_id uuid, p_event_id uuid)
returns table (employee_id uuid, name text)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  if not (ev_for(p_event_id, app_actor_employee(p_actor_id))
          or app_permission_scope(p_actor_id, 'announcement.manage') is not null) then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  return query
  select e.id, u.name
  from ev_in(p_event_id) x
  join employees e on e.id = x.employee_id
  join users u on u.id = e.user_id
  where x.has_place
  order by x.place;
end;
$$;

-- Creates (p_id null) or changes an event. A change to when or where tells everyone who
-- answered Going or Maybe.
create or replace function ev_save(
  p_actor_id    uuid,
  p_id          uuid,
  p_title       text,
  p_about       text,
  p_starts_at   timestamptz,
  p_ends_at     timestamptz,
  p_reply_by    date,
  p_mode        event_mode,
  p_location_id uuid,
  p_venue       text,
  p_meeting_url text,
  p_capacity    integer,
  p_all         boolean,
  p_audience    jsonb,
  p_email_all   boolean
)
returns table (id uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me    uuid := app_actor_employee(p_actor_id);
  v_old   events;
  v_id    uuid;
  v_title text := btrim(coalesce(p_title, ''));
  v_aud   jsonb := case when p_all then '[]'::jsonb else coalesce(p_audience, '[]'::jsonb) end;
  v_url   text := nullif(btrim(coalesce(p_meeting_url, '')), '');
  v_venue text := nullif(btrim(coalesce(p_venue, '')), '');
begin
  perform app_require_actor(p_actor_id);
  if app_permission_scope(p_actor_id, 'announcement.manage') is null then
    raise exception 'forbidden' using errcode = 'AT403';
  end if;
  if char_length(v_title) = 0 or char_length(v_title) > 120 then
    raise exception 'invalid_title' using errcode = 'AT422';
  end if;
  if char_length(coalesce(p_about, '')) > 3000 then
    raise exception 'about_too_long' using errcode = 'AT422';
  end if;
  if p_starts_at is null or p_ends_at is null or p_ends_at <= p_starts_at then
    raise exception 'ends_before_start' using errcode = 'AT422';
  end if;
  if p_id is null and p_starts_at < now() then
    raise exception 'in_the_past' using errcode = 'AT422';
  end if;
  if p_reply_by is not null and p_reply_by > (p_starts_at at time zone 'Asia/Kolkata')::date then
    raise exception 'reply_after_start' using errcode = 'AT422';
  end if;
  if p_mode <> 'online' and (p_location_id is null
       or not exists (select 1 from locations l where l.id = p_location_id)) then
    raise exception 'needs_office' using errcode = 'AT422';
  end if;
  if p_mode <> 'in_person' and (v_url is null or v_url !~ '^https://' or char_length(v_url) > 500) then
    raise exception 'needs_link' using errcode = 'AT422';
  end if;
  if p_capacity is not null and (p_capacity < 1 or p_capacity > 10000) then
    raise exception 'invalid_capacity' using errcode = 'AT422';
  end if;
  if not p_all and jsonb_array_length(v_aud) = 0 then
    raise exception 'no_audience' using errcode = 'AT422';
  end if;
  if jsonb_array_length(v_aud) > 50 or exists (
       select 1 from jsonb_to_recordset(v_aud) as x(kind text, id uuid)
       where x.kind is null or x.id is null
          or x.kind not in ('department', 'location', 'team')
          or (x.kind = 'department' and not exists (select 1 from departments d where d.id = x.id))
          or (x.kind = 'location' and not exists (select 1 from locations l where l.id = x.id))
          or (x.kind = 'team' and not exists (select 1 from teams t where t.id = x.id))) then
    raise exception 'invalid_audience' using errcode = 'AT422';
  end if;

  if p_id is null then
    insert into events (title, about, starts_at, ends_at, reply_by, mode, location_id, venue,
                        meeting_url, capacity, audience_all, email_all, created_by)
    values (v_title, coalesce(p_about, ''), p_starts_at, p_ends_at, p_reply_by, p_mode,
            case when p_mode <> 'online' then p_location_id end,
            case when p_mode <> 'online' then v_venue end,
            case when p_mode <> 'in_person' then v_url end,
            p_capacity, p_all, coalesce(p_email_all, false), v_me)
    returning events.id into v_id;
  else
    select * into v_old from events v where v.id = p_id for update;
    if v_old.id is null then
      raise exception 'not_found' using errcode = 'AT422';
    end if;
    if v_old.cancelled_at is not null then
      raise exception 'cancelled' using errcode = 'AT422';
    end if;
    v_id := p_id;
    update events v
    set title = v_title, about = coalesce(p_about, ''), starts_at = p_starts_at,
        ends_at = p_ends_at, reply_by = p_reply_by, mode = p_mode,
        location_id = case when p_mode <> 'online' then p_location_id end,
        venue = case when p_mode <> 'online' then v_venue end,
        meeting_url = case when p_mode <> 'in_person' then v_url end,
        capacity = p_capacity,
        -- Who's invited and the email choice belong to the invite, which has gone out.
        audience_all = case when v_old.sent_at is null then p_all else v_old.audience_all end,
        email_all = case when v_old.sent_at is null then coalesce(p_email_all, false) else v_old.email_all end,
        updated_at = now()
    where v.id = p_id;
    if v_old.sent_at is not null and (v_old.starts_at <> p_starts_at or v_old.ends_at <> p_ends_at
         or v_old.mode <> p_mode or v_old.location_id is distinct from p_location_id
         or v_old.venue is distinct from v_venue) then
      perform ev_tell_answered(v_id, 'event.changed', ' has a new time or place. Check the details.');
    end if;
    if v_old.sent_at is not null then
      insert into audit_log (actor_id, action, entity, entity_id, details)
      values (p_actor_id, 'event.updated', 'event', v_id, '{}'::jsonb);
      return query select v_id;
      return;
    end if;
  end if;

  delete from event_audience x where x.event_id = v_id;
  insert into event_audience (event_id, kind, ref_id)
  select distinct v_id, x.kind, x.id from jsonb_to_recordset(v_aud) as x(kind text, id uuid);

  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (p_actor_id, case when p_id is null then 'event.created' else 'event.updated' end,
          'event', v_id, '{}'::jsonb);
  return query select v_id;
end;
$$;

create or replace function ev_cancel(p_actor_id uuid, p_event_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform app_require_actor(p_actor_id);
  if app_permission_scope(p_actor_id, 'announcement.manage') is null then
    raise exception 'forbidden' using errcode = 'AT403';
  end if;
  update events v set cancelled_at = now(), updated_at = now()
  where v.id = p_event_id and v.cancelled_at is null;
  if found then
    perform ev_tell_answered(p_event_id, 'event.cancelled', ' is cancelled.');
    insert into audit_log (actor_id, action, entity, entity_id, details)
    values (p_actor_id, 'event.cancelled', 'event', p_event_id, '{}'::jsonb);
  end if;
end;
$$;

-- Links (or, with null, unlinks) a Moments post with the event's photos.
create or replace function ev_link_photos(p_actor_id uuid, p_event_id uuid, p_moment_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform app_require_actor(p_actor_id);
  if app_permission_scope(p_actor_id, 'announcement.manage') is null then
    raise exception 'forbidden' using errcode = 'AT403';
  end if;
  if p_moment_id is not null and not exists (
       select 1 from moments m join moment_images i on i.moment_id = m.id where m.id = p_moment_id) then
    raise exception 'no_photos' using errcode = 'AT422';
  end if;
  update events v set photos_moment_id = p_moment_id, updated_at = now() where v.id = p_event_id;
end;
$$;

-- Recent Moments posts with photos, to link to an event.
create or replace function ev_photo_posts(p_actor_id uuid)
returns table (moment_id uuid, author text, body text, photos integer, created_at timestamptz)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  if app_permission_scope(p_actor_id, 'announcement.manage') is null then
    raise exception 'forbidden' using errcode = 'AT403';
  end if;
  return query
  select m.id, u.name, left(m.body, 140), count(i.upload_id)::int, m.created_at
  from moments m
  join moment_images i on i.moment_id = m.id
  join employees e on e.id = m.author_id
  join users u on u.id = e.user_id
  where m.created_at > now() - interval '90 days'
  group by m.id, u.name
  order by m.created_at desc
  limit 30;
end;
$$;

-- What a calendar file needs, for someone who may see the event.
create or replace function ev_ics(p_actor_id uuid, p_event_id uuid)
returns table (id uuid, title text, about text, starts_at timestamptz, ends_at timestamptz,
               place text, meeting_url text, organiser text, cancelled boolean, updated_at timestamptz)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  return query
  select l.id, l.title, l.about, l.starts_at, l.ends_at,
         nullif(concat_ws(', ', l.venue, l.location || ' office'), ''), l.meeting_url, l.organiser,
         l.cancelled, v.updated_at
  from ev_list(p_actor_id, 'upcoming') l join events v on v.id = l.id
  where l.id = p_event_id;
end;
$$;

-- The same for the invite email: only for someone invited (found by their work email).
create or replace function job_event_ics(p_event_id uuid, p_email text)
returns table (id uuid, title text, about text, starts_at timestamptz, ends_at timestamptz,
               place text, meeting_url text, organiser text, cancelled boolean, updated_at timestamptz)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select v.id, v.title, v.about, v.starts_at, v.ends_at,
         nullif(concat_ws(', ', v.venue, l.name || ' office'), ''),
         -- The link is for people with a place: an invite doesn't carry it.
         null::text, ou.name, v.cancelled_at is not null, v.updated_at
  from events v
  join employees oe on oe.id = v.created_by
  join users ou on ou.id = oe.user_id
  left join locations l on l.id = v.location_id
  where v.id = p_event_id
    and exists (select 1 from ev_invitees(p_event_id) i join users u on u.id = i.user_id
                where u.email = lower(p_email));
$$;

-- Sends invites for new events, once each.
create or replace function job_events_send()
returns table (sent integer)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_e     events;
  v_count integer := 0;
begin
  for v_e in
    select * from events v
    where v.sent_at is null and v.cancelled_at is null and v.ends_at > now()
    for update skip locked
  loop
    insert into notifications (user_id, kind, type, lead, bold, rest, link, ref, needs_action,
                               email_state)
    select i.user_id, 'company', 'event.invite', 'You''re invited: ', left(v_e.title, 200),
           ' on ' || to_char(v_e.starts_at at time zone 'Asia/Kolkata', 'Dy FMDD Mon, FMHH12:MI am'),
           '/events?id=' || v_e.id, 'event:' || v_e.id || ':' || i.user_id, false,
           case when v_e.email_all or notifications_wants_email(i.user_id, 'company')
                then 'pending'::notification_email_state else 'none' end
    from ev_invitees(v_e.id) i;
    update events v set sent_at = now() where v.id = v_e.id;
    v_count := v_count + 1;
  end loop;
  return query select v_count;
end;
$$;
