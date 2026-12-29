-- Triggers that turn things happening elsewhere into notifications. Each one only adds rows to
-- notifications, so a mistake here never blocks the change itself... except that a trigger
-- error would: keep these simple. Emails that already exist on their own (helpdesk, asset
-- requests to IT, reminders) pass p_email false; the rest use the plain notification email.

-- Active users holding a permission with scope 'all'.
create or replace function notify_holders(p_permission text)
returns setof uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select u.id from users u
  join employees e on e.user_id = u.id
  where u.status = 'active' and e.status in ('active', 'notice_period')
    and app_permission_scope(u.id, p_permission) is not distinct from 'all';
$$;
revoke execute on function notify_holders(text) from public, app_exec;

-- ---- Leave ----
create or replace function notify_leave_trg()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ref  text := 'leave:' || new.id;
  v_type text := (select t.name from leave_types t where t.id = new.leave_type_id);
  v_days text := notify_days(new.start_date, new.end_date) || ', '
                 || rtrim(to_char(new.days, 'FM990.9'), '.') || case when new.days = 1 then ' day' else ' days' end;
begin
  if tg_op = 'INSERT' and new.status = 'pending' then
    perform notify_employee(new.approver_id, 'approval', 'leave.requested', '', notify_name(new.employee_id),
      ' asked for ' || lower(v_type) || ': ' || v_days, '/leaves/approvals', v_ref, true, true);
  elsif tg_op = 'UPDATE' and old.status = 'pending' and new.status <> 'pending' then
    perform notify_done(v_ref);
    if new.status in ('approved', 'rejected') then
      perform notify_employee(new.employee_id, 'request', 'leave.' || new.status::text,
        'Your ' || lower(v_type) || ' on ', notify_days(new.start_date, new.end_date),
        case when new.status = 'approved' then ' was approved' else ' was declined' end
          || coalesce(' by ' || notify_name(new.approver_id), ''),
        '/leaves', v_ref, false, true);
    end if;
  end if;
  return null;
end;
$$;
drop trigger if exists notify_leave on leave_requests;
create trigger notify_leave after insert or update of status on leave_requests
  for each row execute function notify_leave_trg();

-- ---- Attendance fixes ----
create or replace function notify_fix_trg()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ref text := 'fix:' || new.id;
begin
  if tg_op = 'INSERT' and new.status = 'pending' then
    perform notify_employee(new.approver_id, 'approval', 'fix.requested', '', notify_name(new.employee_id),
      ' asked to fix their attendance on ' || notify_day(new.day), '/attendance/team', v_ref, true, true);
  elsif tg_op = 'UPDATE' and old.status = 'pending' and new.status <> 'pending' then
    perform notify_done(v_ref);
    if new.status in ('approved', 'rejected') then
      perform notify_employee(new.employee_id, 'request', 'fix.' || new.status::text,
        'Your attendance fix for ', notify_day(new.day),
        case when new.status = 'approved' then ' was approved' else ' was declined' end,
        '/attendance', v_ref, false, true);
    end if;
  end if;
  return null;
end;
$$;
drop trigger if exists notify_fix on attendance_fixes;
create trigger notify_fix after insert or update of status on attendance_fixes
  for each row execute function notify_fix_trg();

-- ---- Timesheets ----
create or replace function notify_timesheet_trg()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ref  text := 'timesheet:' || new.id;
  v_week text := 'the week of ' || notify_day(new.week_start);
begin
  if new.status is not distinct from old.status then
    return null;
  end if;
  if new.status = 'submitted' then
    perform notify_employee((select e.manager_id from employees e where e.id = new.employee_id),
      'approval', 'timesheet.submitted', '', notify_name(new.employee_id),
      '''s timesheet for ' || v_week || ' is waiting', '/timesheet', v_ref, true, true);
  elsif old.status = 'submitted' then
    perform notify_done(v_ref);
    if new.status in ('approved', 'returned') then
      perform notify_employee(new.employee_id, 'request', 'timesheet.' || new.status::text,
        'Your timesheet for ', v_week,
        case when new.status = 'approved' then ' was approved'
             else ' came back' || coalesce(': ' || left(new.return_note, 120), '') end,
        '/timesheet', v_ref, false, true);
    end if;
  end if;
  return null;
end;
$$;
drop trigger if exists notify_timesheet on timesheets;
create trigger notify_timesheet after update of status on timesheets
  for each row execute function notify_timesheet_trg();

-- ---- Moments: kudos, comments, wishes ----
create or replace function notify_kudos_trg()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.kudos_to is not null and new.kudos_to <> new.author_id then
    perform notify_employee(new.kudos_to, 'people', 'moment.kudos', '', notify_name(new.author_id),
      ' gave you kudos: "' || left(new.body, 100) || case when char_length(new.body) > 100 then '…' else '' end || '"',
      '/moments/' || new.id, 'moment:' || new.id, false, true);
  end if;
  return null;
end;
$$;
drop trigger if exists notify_kudos on moments;
create trigger notify_kudos after insert on moments
  for each row execute function notify_kudos_trg();

create or replace function notify_comment_trg()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_author uuid := (select m.author_id from moments m where m.id = new.moment_id);
begin
  if v_author is not null and v_author <> new.author_id then
    perform notify_employee(v_author, 'people', 'moment.comment', '', notify_name(new.author_id),
      ' commented on your post: "' || left(new.body, 80) || case when char_length(new.body) > 80 then '…' else '' end || '"',
      '/moments/' || new.moment_id, 'moment:' || new.moment_id, false, true);
  end if;
  return null;
end;
$$;
drop trigger if exists notify_comment on moment_comments;
create trigger notify_comment after insert on moment_comments
  for each row execute function notify_comment_trg();

create or replace function notify_wish_trg()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.celebrant_id <> new.wisher_id then
    perform notify_employee(new.celebrant_id, 'people', 'moment.wish', '', notify_name(new.wisher_id),
      case new.kind when 'birthday' then ' wished you a happy birthday'
                    when 'anniversary' then ' wished you a happy work anniversary'
                    else ' welcomed you to the team' end,
      '/moments', null, false, true);
  end if;
  return null;
end;
$$;
drop trigger if exists notify_wish on celebration_wishes;
create trigger notify_wish after insert on celebration_wishes
  for each row execute function notify_wish_trg();

-- ---- Helpdesk (it has its own emails) ----
create or replace function notify_ticket_trg()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ref   text := helpdesk_ref(new.team, new.number);
  v_link  text := '/help/' || new.id;
  v_agent uuid;
begin
  if tg_op = 'INSERT' then
    for v_agent in select h from notify_holders('helpdesk.' || new.team::text) h loop
      if v_agent is distinct from (select e.user_id from employees e where e.id = new.requester_id) then
        perform notify(v_agent, 'helpdesk', 'ticket.new', 'New ticket ', v_ref,
          ' from ' || notify_name(new.requester_id) || ': ' || new.subject, v_link,
          'ticket:' || new.id, false, false);
      end if;
    end loop;
    return null;
  end if;
  if new.assignee_id is distinct from old.assignee_id and new.assignee_id is not null then
    perform notify_employee(new.assignee_id, 'helpdesk', 'ticket.assigned', 'Ticket ', v_ref,
      ' "' || new.subject || '" was assigned to you', v_link, 'ticket:' || new.id, false, false);
  end if;
  if new.status = 'resolved' and old.status <> 'resolved' then
    perform notify_employee(new.requester_id, 'helpdesk', 'ticket.resolved', 'Your ticket ', v_ref,
      ' "' || new.subject || '" was resolved', v_link, 'ticket:' || new.id, false, false);
  end if;
  return null;
end;
$$;
drop trigger if exists notify_ticket on tickets;
create trigger notify_ticket after insert or update of assignee_id, status on tickets
  for each row execute function notify_ticket_trg();

create or replace function notify_ticket_message_trg()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_t tickets;
begin
  if new.kind <> 'reply' then
    return null;
  end if;
  select * into v_t from tickets t where t.id = new.ticket_id;
  if new.author_id = v_t.requester_id then
    perform notify_employee(v_t.assignee_id, 'helpdesk', 'ticket.requester_reply', '',
      notify_name(new.author_id), ' replied on ' || helpdesk_ref(v_t.team, v_t.number),
      '/help/' || v_t.id, 'ticket:' || v_t.id, false, false);
  else
    perform notify_employee(v_t.requester_id, 'helpdesk', 'ticket.reply', '',
      notify_name(new.author_id), ' replied on your ticket ' || helpdesk_ref(v_t.team, v_t.number),
      '/help/' || v_t.id, 'ticket:' || v_t.id, false, false);
  end if;
  return null;
end;
$$;
drop trigger if exists notify_ticket_message on ticket_messages;
create trigger notify_ticket_message after insert on ticket_messages
  for each row execute function notify_ticket_message_trg();

-- ---- Asset requests (IT already gets an email for new ones) ----
create or replace function notify_asset_request_trg()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ref  text := 'asset_request:' || new.id;
  v_what text := coalesce(new.details, 'your request');
  v_it   uuid;
begin
  if tg_op = 'INSERT' then
    for v_it in select u.id from users u
                join user_roles ur on ur.user_id = u.id
                join roles r on r.id = ur.role_id and r.key = 'it'
                join employees e on e.user_id = u.id
                where u.status = 'active' and e.status in ('active', 'notice_period')
                  and e.id <> new.employee_id loop
      perform notify(v_it, 'approval', 'asset_request.new', '', notify_name(new.employee_id),
        case when new.kind::text = 'problem' then ' reported a problem: ' else ' asked for: ' end || left(v_what, 120),
        '/assets?tab=requests', v_ref, true, false);
    end loop;
  elsif new.status <> old.status and old.status = 'waiting' then
    perform notify_done(v_ref);
    if new.status in ('done', 'declined') then
      perform notify_employee(new.employee_id, 'request', 'asset_request.' || new.status::text,
        'IT ', case when new.status = 'done' then 'sorted' else 'declined' end,
        ' your request: ' || left(v_what, 120), '/assets/mine', v_ref, false, true);
    end if;
  end if;
  return null;
end;
$$;
drop trigger if exists notify_asset_request on asset_requests;
create trigger notify_asset_request after insert or update of status on asset_requests
  for each row execute function notify_asset_request_trg();

-- ---- Onboarding: a buddy is picked (they get their own email too) ----
create or replace function notify_buddy_trg()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.buddy_id is not null and new.buddy_id is distinct from old.buddy_id then
    perform notify_employee(new.buddy_id, 'onboarding', 'onboarding.buddy', 'You''re ',
      notify_name(new.employee_id) || '''s buddy', ': they start on ' || notify_day(new.start_date),
      '/onboarding/' || new.id, 'onboarding:' || new.id, false, false);
  end if;
  return null;
end;
$$;
drop trigger if exists notify_buddy on onboardings;
create trigger notify_buddy after update of buddy_id on onboardings
  for each row execute function notify_buddy_trg();

-- ---- Documents and policies ----
create or replace function notify_document_reminder_trg()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform notify_employee(new.employee_id, 'reminder', 'documents.missing', 'HR needs ',
    'a few documents', ' from you', '/documents', 'documents:' || new.employee_id, false, false);
  return null;
end;
$$;
drop trigger if exists notify_document_reminder on document_reminders;
create trigger notify_document_reminder after insert on document_reminders
  for each row execute function notify_document_reminder_trg();

create or replace function notify_policy_version_trg()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_policy policies;
  v_emp    uuid;
begin
  select * into v_policy from policies p where p.id = new.policy_id;
  if not new.asks_again or not v_policy.needs_ack or v_policy.retired_at is not null then
    return null;
  end if;
  for v_emp in select e.id from policies_people() e loop
    perform notify_employee(v_emp, 'reminder', 'policy.published', 'Please read and confirm ',
      v_policy.title, case when new.version > 1 then ' (version ' || new.version || ')' else '' end
        || coalesce(' by ' || notify_day(new.confirm_by), ''),
      '/policies/' || new.policy_id, 'policy:' || new.policy_id, false, true);
  end loop;
  return null;
end;
$$;
drop trigger if exists notify_policy_version on policy_versions;
create trigger notify_policy_version after insert on policy_versions
  for each row execute function notify_policy_version_trg();

-- ---- Leaving ----
create or replace function notify_exit_letter_trg()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.sent_at is not null and old.sent_at is null then
    perform notify_employee(new.employee_id, 'leaving', 'exit.letter_sent', 'Your ',
      lower(new.approved_heading), ' is in My documents', '/documents', null, false, false);
  end if;
  return null;
end;
$$;
drop trigger if exists notify_exit_letter on exit_letters;
create trigger notify_exit_letter after update of sent_at on exit_letters
  for each row execute function notify_exit_letter_trg();

create or replace function notify_exit_interview_trg()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_hr uuid;
begin
  for v_hr in select h from notify_holders('exits.manage') h loop
    perform notify(v_hr, 'leaving', 'exit.interview', '', notify_name(new.employee_id),
      ' sent their exit interview', '/employees/' || new.employee_id, null, false, true);
  end loop;
  return null;
end;
$$;
drop trigger if exists notify_exit_interview on exit_interviews;
create trigger notify_exit_interview after insert on exit_interviews
  for each row execute function notify_exit_interview_trg();

-- ---- Sign-in and security ----
create or replace function notify_password_trg()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if old.password_hash is not null and new.password_hash is distinct from old.password_hash then
    -- The password-changed email goes on its own; this is the bell's copy.
    perform notify(new.id, 'security', 'security.password', 'Your ', 'password',
      ' was changed. If that wasn''t you, tell IT straight away.', null, null, false, false);
  end if;
  return null;
end;
$$;
drop trigger if exists notify_password on users;
create trigger notify_password after update of password_hash on users
  for each row execute function notify_password_trg();

-- "Chrome on Windows" from a user agent, roughly.
create or replace function notify_device(p_user_agent text)
returns text
language sql
immutable
set search_path = public, pg_temp
as $$
  select case
           when p_user_agent ilike '%edg/%' then 'Edge'
           when p_user_agent ilike '%chrome/%' then 'Chrome'
           when p_user_agent ilike '%firefox/%' then 'Firefox'
           when p_user_agent ilike '%safari/%' then 'Safari'
           else 'A browser' end
         || ' on '
         || case
              when p_user_agent ilike '%iphone%' then 'iPhone'
              when p_user_agent ilike '%ipad%' then 'iPad'
              when p_user_agent ilike '%android%' then 'Android'
              when p_user_agent ilike '%windows%' then 'Windows'
              when p_user_agent ilike '%mac os%' then 'Mac'
              when p_user_agent ilike '%linux%' then 'Linux'
              else 'a new device' end;
$$;

-- A sign-in from a browser and device this person hasn't used in their recent sessions.
-- Not the very first sign-in: there's nothing to compare with.
create or replace function notify_session_trg()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_device text := notify_device(new.user_agent);
begin
  if exists (select 1 from sessions s where s.user_id = new.user_id and s.id <> new.id)
     and not exists (select 1 from sessions s
                     where s.user_id = new.user_id and s.id <> new.id
                       and notify_device(s.user_agent) = v_device) then
    perform notify(new.user_id, 'security', 'security.new_sign_in', 'New sign-in: ', v_device,
      coalesce(' from ' || host(new.ip), '') || '. If that wasn''t you, change your password.',
      null, null, false, true);
  end if;
  return null;
end;
$$;
drop trigger if exists notify_session on sessions;
create trigger notify_session after insert on sessions
  for each row execute function notify_session_trg();
