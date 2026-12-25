-- Shared pieces for the helpdesk functions. Internal: not for the app login on its own.

-- A ticket's reference: IT-218, HR-104, FIN-061, FAC-033.
create or replace function helpdesk_ref(p_team ticket_team, p_number int)
returns text
language sql
immutable
set search_path = public, pg_temp
as $$
  select case p_team when 'it' then 'IT' when 'hr' then 'HR' when 'finance' then 'FIN'
                     else 'FAC' end || '-' || lpad(p_number::text, 3, '0');
$$;
revoke execute on function helpdesk_ref(ticket_team, int) from public, app_exec;

-- Does this person answer the team's tickets (helpdesk.<team>)?
create or replace function helpdesk_is_agent(p_actor_id uuid, p_team ticket_team)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select app_permission_scope(p_actor_id, 'helpdesk.' || p_team::text) is not distinct from 'all';
$$;
revoke execute on function helpdesk_is_agent(uuid, ticket_team) from public, app_exec;

-- The people who answer a team's tickets and can still sign in: for the assignee picker and
-- the emails.
create or replace function helpdesk_team_people(p_team ticket_team)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'user_id', u.id, 'name', u.name,
                                               'email', u.email) order by u.name), '[]'::jsonb)
  from users u
  join employees e on e.user_id = u.id
  where u.status = 'active' and e.status in ('active', 'notice_period')
    and exists (select 1 from user_roles ur
                join role_permissions rp on rp.role_id = ur.role_id
                join permissions p on p.id = rp.permission_id
                where ur.user_id = u.id and p.key = 'helpdesk.' || p_team::text and rp.scope = 'all');
$$;
revoke execute on function helpdesk_team_people(ticket_team) from public, app_exec;

-- Locks a ticket the person may see, and says whether they answer it. A ticket they can't see
-- is not_found: nobody learns it exists.
create or replace function helpdesk_lock(p_actor_id uuid, p_ticket_id uuid, out ticket tickets, out is_agent boolean)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform app_require_actor(p_actor_id);
  select * into ticket from tickets t where t.id = p_ticket_id for update;
  if ticket.id is null then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  is_agent := helpdesk_is_agent(p_actor_id, ticket.team);
  if not is_agent and ticket.requester_id is distinct from app_actor_employee(p_actor_id) then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
end;
$$;
revoke execute on function helpdesk_lock(uuid, uuid) from public, app_exec;

-- Attaches the actor's pending uploads to a message, with the names and sizes the browser gave.
-- p_files: [{ "upload_id": uuid, "name": text, "size": int }], at most 5.
create or replace function helpdesk_attach(p_actor_id uuid, p_message_id uuid, p_files jsonb)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_me    uuid := app_actor_employee(p_actor_id);
  v_count int := jsonb_array_length(coalesce(p_files, '[]'::jsonb));
begin
  if v_count = 0 then
    return;
  end if;
  if v_count > 5 then
    raise exception 'too_many_files' using errcode = 'AT422';
  end if;
  if (select count(*) from (
        select 1 from uploads u
        join jsonb_to_recordset(p_files) as f(upload_id uuid, name text, size int) on f.upload_id = u.id
        where u.owner_id = v_me and u.status = 'pending'
        for update of u) mine) <> v_count then
    raise exception 'invalid_upload' using errcode = 'AT422';
  end if;

  insert into ticket_attachments (message_id, upload_id, file_name, size_bytes)
  select p_message_id, f.upload_id,
         left(coalesce(nullif(regexp_replace(btrim(f.name), '[\\/\x00-\x1f]', '_', 'g'), ''), 'file'), 120),
         greatest(f.size, 1)
  from jsonb_to_recordset(p_files) as f(upload_id uuid, name text, size int);
  update uploads u set status = 'attached'
  where u.id in (select f.upload_id from jsonb_to_recordset(p_files) as f(upload_id uuid, name text, size int));
end;
$$;
revoke execute on function helpdesk_attach(uuid, uuid, jsonb) from public, app_exec;
