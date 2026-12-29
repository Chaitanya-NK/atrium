-- Notifications: the helpers other functions and triggers call, what the bell reads, email
-- choices, and the queue the app empties. Recipients are users; most callers know an employee.

create or replace function notifications_wants_email(p_user_id uuid, p_kind notification_kind)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select case
    when p_kind = 'security' then true
    else coalesce((select p.email from notification_prefs p
                   where p.user_id = p_user_id and p.kind = p_kind),
                  p_kind not in ('people', 'company'))
  end;
$$;
revoke execute on function notifications_wants_email(uuid, notification_kind) from public, app_exec;

-- Adds one notification. p_email: send the plain notification email too (when the person wants
-- it). Callers whose event already has its own email pass false. Internal.
create or replace function notify(
  p_user_id      uuid,
  p_kind         notification_kind,
  p_type         text,
  p_lead         text,
  p_bold         text,
  p_rest         text,
  p_link         text,
  p_ref          text,
  p_needs_action boolean,
  p_email        boolean
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_user_id is null then
    return;
  end if;
  insert into notifications (user_id, kind, type, lead, bold, rest, link, ref, needs_action,
                             email_state)
  values (p_user_id, p_kind, p_type, left(coalesce(p_lead, ''), 200), left(coalesce(p_bold, ''), 200),
          left(coalesce(p_rest, ''), 400), p_link, p_ref, coalesce(p_needs_action, false),
          case when p_email and notifications_wants_email(p_user_id, p_kind)
               then 'pending'::notification_email_state else 'none' end);
end;
$$;
revoke execute on function notify(uuid, notification_kind, text, text, text, text, text, text, boolean, boolean)
  from public, app_exec;

-- The same, for an employee (no-op for someone without a user, or who has left).
create or replace function notify_employee(
  p_employee_id  uuid,
  p_kind         notification_kind,
  p_type         text,
  p_lead         text,
  p_bold         text,
  p_rest         text,
  p_link         text,
  p_ref          text,
  p_needs_action boolean,
  p_email        boolean
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid;
begin
  select e.user_id into v_user from employees e
  where e.id = p_employee_id and e.status <> 'exited';
  perform notify(v_user, p_kind, p_type, p_lead, p_bold, p_rest, p_link, p_ref, p_needs_action,
                 p_email);
end;
$$;
revoke execute on function notify_employee(uuid, notification_kind, text, text, text, text, text, text, boolean, boolean)
  from public, app_exec;

-- Something that needed someone is handled: its "Needs you" items stop needing anyone.
create or replace function notify_done(p_ref text)
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  update notifications set done_at = clock_timestamp(), read_at = coalesce(read_at, clock_timestamp())
  where ref = p_ref and needs_action and done_at is null;
$$;
revoke execute on function notify_done(text) from public, app_exec;

-- Short names and dates for sentences.
create or replace function notify_name(p_employee_id uuid)
returns text
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select u.name from employees e join users u on u.id = e.user_id where e.id = p_employee_id;
$$;
revoke execute on function notify_name(uuid) from public, app_exec;

create or replace function notify_day(p_day date)
returns text
language sql
immutable
set search_path = public, pg_temp
as $$
  select to_char(p_day, 'Dy FMDD Mon');
$$;

create or replace function notify_days(p_from date, p_to date)
returns text
language sql
immutable
set search_path = public, pg_temp
as $$
  select case when p_from = p_to then notify_day(p_from)
              else notify_day(p_from) || ' – ' || notify_day(p_to) end;
$$;

-- ---- What the bell and the page read ----

create or replace function notifications_list(
  p_actor_id uuid,
  p_filter   text,
  p_before   timestamptz,
  p_limit    integer,
  -- The bell keeps what's waiting on you at the top; the page is in time order, so it can page.
  p_pin_needs boolean
)
returns table (
  id uuid, kind notification_kind, type text, lead text, bold text, rest text, link text,
  needs_action boolean, read boolean, created_at timestamptz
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
  select n.id, n.kind, n.type, n.lead, n.bold, n.rest, n.link,
         n.needs_action and n.done_at is null, n.read_at is not null, n.created_at
  from notifications n
  where n.user_id = p_actor_id
    and (p_before is null or n.created_at < p_before)
    and case coalesce(p_filter, 'all')
          when 'all' then true
          when 'unread' then n.read_at is null
          when 'needs' then n.needs_action and n.done_at is null
          else n.kind::text = p_filter
        end
  order by case when p_pin_needs then (n.needs_action and n.done_at is null) end desc nulls last,
           n.created_at desc
  limit least(greatest(coalesce(p_limit, 30), 1), 100);
end;
$$;

create or replace function notifications_counts(p_actor_id uuid)
returns table (unread integer, needs integer)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  return query
  select count(*) filter (where n.read_at is null)::int,
         count(*) filter (where n.needs_action and n.done_at is null)::int
  from notifications n where n.user_id = p_actor_id;
end;
$$;

-- Marks some (or, with null, all) of the actor's notifications read.
create or replace function notifications_mark_read(p_actor_id uuid, p_ids uuid[])
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform app_require_actor(p_actor_id);
  update notifications n set read_at = clock_timestamp()
  where n.user_id = p_actor_id and n.read_at is null
    and (p_ids is null or n.id = any (p_ids));
end;
$$;

-- Takes some off the list. Something still waiting on them can't be dismissed.
create or replace function notifications_dismiss(p_actor_id uuid, p_ids uuid[])
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform app_require_actor(p_actor_id);
  delete from notifications n
  where n.user_id = p_actor_id and n.id = any (p_ids)
    and not (n.needs_action and n.done_at is null);
end;
$$;

create or replace function notification_prefs_get(p_actor_id uuid)
returns table (kind notification_kind, email boolean, locked boolean)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  return query
  select k, notifications_wants_email(p_actor_id, k), k = 'security'
  from unnest(enum_range(null::notification_kind)) k;
end;
$$;

create or replace function notification_prefs_save(
  p_actor_id uuid,
  p_kind     notification_kind,
  p_email    boolean
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform app_require_actor(p_actor_id);
  if p_kind = 'security' then
    raise exception 'locked' using errcode = 'AT422';
  end if;
  insert into notification_prefs (user_id, kind, email) values (p_actor_id, p_kind, p_email)
  on conflict (user_id, kind) do update set email = excluded.email, updated_at = now();
end;
$$;

-- An email Atrium already sends on its own (helpdesk, reminders…): may it go to this address?
-- Addresses that aren't a user's (a leaver's personal email) always may.
create or replace function notifications_email_allowed(p_email text, p_kind notification_kind)
returns table (allowed boolean)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce((select notifications_wants_email(u.id, p_kind) from users u
                   where lower(u.email) = lower(p_email)), true);
$$;

-- ---- The email queue ----

-- Takes up to p_limit waiting emails, marking them sent; a failed one goes back with
-- job_notification_email_failed. Safe to run from two places at once.
create or replace function job_notification_emails_claim(p_limit integer)
returns table (id uuid, email text, name text, kind notification_kind, lead text, bold text,
               rest text, link text)
language sql
security definer
set search_path = public, pg_temp
as $$
  with picked as (
    select n.id from notifications n
    where n.email_state = 'pending'
    order by n.created_at
    limit greatest(p_limit, 1)
    for update skip locked
  )
  update notifications n set email_state = 'sent', emailed_at = now()
  from picked, users u
  where n.id = picked.id and u.id = n.user_id
  returning n.id, u.email, u.name, n.kind, n.lead, n.bold, n.rest, n.link;
$$;

create or replace function job_notification_email_failed(p_id uuid)
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  update notifications set email_state = 'failed' where id = p_id;
$$;

-- Notifications older than 90 days go, unless something still waits on them.
create or replace function job_notifications_purge(p_today date)
returns table (deleted integer)
language sql
security definer
set search_path = public, pg_temp
as $$
  with gone as (
    delete from notifications n
    where n.created_at < p_today - 90 and not (n.needs_action and n.done_at is null)
    returning 1
  )
  select count(*)::int from gone;
$$;
