-- Changing tickets. Each function returns who to email (as { email, name } objects); only the
-- server sees the addresses.

-- Raises a ticket. p_files: [{ upload_id, name, size }] from the browser's uploads.
create or replace function helpdesk_create(
  p_actor_id    uuid,
  p_team        ticket_team,
  p_category_id uuid,
  p_priority    ticket_priority,
  p_subject     text,
  p_body        text,
  p_asset_id    uuid,
  p_files       jsonb
)
returns table (ticket_id uuid, ref text, requester text, notify jsonb)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me      uuid := app_actor_employee(p_actor_id);
  v_subject text := btrim(coalesce(p_subject, ''));
  v_body    text := btrim(coalesce(p_body, ''));
  v_number  int;
  v_id      uuid;
  v_message uuid;
begin
  perform app_require_actor(p_actor_id);
  if v_me is null then
    raise exception 'Not allowed: helpdesk.create' using errcode = 'AT403';
  end if;
  if p_team is null then
    raise exception 'team_required' using errcode = 'AT422';
  end if;
  if not exists (select 1 from ticket_categories c where c.id = p_category_id and c.team = p_team) then
    raise exception 'category_invalid' using errcode = 'AT422';
  end if;
  if v_subject = '' or char_length(v_subject) > 120 then
    raise exception 'subject_invalid' using errcode = 'AT422';
  end if;
  if v_body = '' or char_length(v_body) > 5000 then
    raise exception 'body_invalid' using errcode = 'AT422';
  end if;
  if p_asset_id is not null and (p_team <> 'it'
       or not exists (select 1 from assets a where a.id = p_asset_id and a.holder_id = v_me)) then
    raise exception 'asset_not_yours' using errcode = 'AT422';
  end if;

  update ticket_counters c set last = c.last + 1 where c.team = p_team returning c.last into v_number;
  insert into tickets (team, number, category_id, requester_id, subject, priority, asset_id)
  values (p_team, v_number, p_category_id, v_me, v_subject, coalesce(p_priority, 'normal'), p_asset_id)
  returning id into v_id;
  insert into ticket_messages (ticket_id, author_id, kind, body)
  values (v_id, v_me, 'reply', v_body)
  returning id into v_message;
  perform helpdesk_attach(p_actor_id, v_message, p_files);
  insert into ticket_events (ticket_id, actor_id, kind, details)
  values (v_id, v_me, 'created', jsonb_build_object('priority', coalesce(p_priority, 'normal')));

  return query
  select v_id, helpdesk_ref(p_team, v_number), (select u.name from users u where u.id = p_actor_id),
         (select coalesce(jsonb_agg(jsonb_build_object('email', p->>'email', 'name', p->>'name')), '[]'::jsonb)
          from jsonb_array_elements(helpdesk_team_people(p_team)) p
          where (p->>'user_id')::uuid <> p_actor_id);
end;
$$;

-- Adds to the conversation. The person who raised it can only reply; the team can reply or add
-- an internal note, and with a reply set the status: 'waiting' (asks them something) or
-- 'resolved'. A reply from the person moves a waiting or resolved ticket back to the team.
create or replace function helpdesk_reply(
  p_actor_id  uuid,
  p_ticket_id uuid,
  p_kind      ticket_message_kind,
  p_body      text,
  p_status    ticket_status,
  p_files     jsonb
)
returns table (message_id uuid, ref text, team ticket_team, subject text, status ticket_status, to_requester boolean, notify jsonb)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_lock    record := helpdesk_lock(p_actor_id, p_ticket_id);
  v_ticket  tickets := v_lock.ticket;
  v_me      uuid := app_actor_employee(p_actor_id);
  v_body    text := btrim(coalesce(p_body, ''));
  v_status  ticket_status := v_ticket.status;
  v_message uuid;
  v_notify  jsonb := '[]'::jsonb;
  v_to_req  boolean := false;
begin
  if v_body = '' or char_length(v_body) > 5000 then
    raise exception 'body_invalid' using errcode = 'AT422';
  end if;
  if v_ticket.status = 'closed' then
    raise exception 'ticket_closed' using errcode = 'AT422';
  end if;
  if p_kind = 'note' and not v_lock.is_agent then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  if p_status is not null and (not v_lock.is_agent or p_kind <> 'reply'
                               or p_status not in ('in_progress', 'waiting', 'resolved')) then
    raise exception 'status_invalid' using errcode = 'AT422';
  end if;

  insert into ticket_messages (ticket_id, author_id, kind, body)
  values (v_ticket.id, v_me, p_kind, v_body)
  returning id into v_message;
  perform helpdesk_attach(p_actor_id, v_message, p_files);

  if v_lock.is_agent and v_ticket.requester_id is distinct from v_me then
    if p_kind = 'reply' then
      -- Answering a ticket nobody had picks it up.
      v_status := coalesce(p_status, case when v_ticket.status in ('open', 'waiting') then 'in_progress'
                                          else v_ticket.status end);
      update tickets t set
        first_replied_at = coalesce(t.first_replied_at, now()),
        assignee_id = coalesce(t.assignee_id, v_me),
        status = v_status,
        resolved_at = case when v_status = 'resolved' then now() end
      where t.id = v_ticket.id;
      if v_ticket.assignee_id is null then
        insert into ticket_events (ticket_id, actor_id, kind) values (v_ticket.id, v_me, 'picked_up');
      end if;
      if v_status <> v_ticket.status then
        insert into ticket_events (ticket_id, actor_id, kind, details)
        values (v_ticket.id, v_me, 'status', jsonb_build_object('from', v_ticket.status, 'to', v_status));
      end if;
      v_to_req := true;
      select coalesce(jsonb_agg(jsonb_build_object('email', u.email, 'name', u.name)), '[]'::jsonb) into v_notify
      from employees e join users u on u.id = e.user_id
      where e.id = v_ticket.requester_id and u.status = 'active';
    end if;
  else
    -- The person who raised it: back to the team.
    if v_ticket.status in ('waiting', 'resolved') then
      v_status := case when v_ticket.assignee_id is null then 'open' else 'in_progress' end;
      update tickets t set status = v_status, resolved_at = null where t.id = v_ticket.id;
      insert into ticket_events (ticket_id, actor_id, kind, details)
      values (v_ticket.id, v_me, 'status', jsonb_build_object('from', v_ticket.status, 'to', v_status));
    end if;
    select coalesce(jsonb_agg(jsonb_build_object('email', p->>'email', 'name', p->>'name')), '[]'::jsonb)
    into v_notify
    from jsonb_array_elements(helpdesk_team_people(v_ticket.team)) p
    where (p->>'user_id')::uuid <> p_actor_id
      and (v_ticket.assignee_id is null or (p->>'id')::uuid = v_ticket.assignee_id);
  end if;

  update tickets t set updated_at = now() where t.id = v_ticket.id;

  return query
  select v_message, helpdesk_ref(v_ticket.team, v_ticket.number), v_ticket.team, v_ticket.subject, v_status, v_to_req,
         case when p_kind = 'note' then '[]'::jsonb else v_notify end;
end;
$$;

-- The team changes a ticket: status, priority, category, who has it. Null leaves a field as it is.
-- Resolving here tells the person.
create or replace function helpdesk_update(
  p_actor_id    uuid,
  p_ticket_id   uuid,
  p_status      ticket_status,
  p_priority    ticket_priority,
  p_category_id uuid,
  p_assignee_id uuid
)
returns table (ref text, team ticket_team, subject text, resolved boolean, notify jsonb)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_lock   record := helpdesk_lock(p_actor_id, p_ticket_id);
  v_t      tickets := v_lock.ticket;
  v_me     uuid := app_actor_employee(p_actor_id);
  v_status ticket_status := coalesce(p_status, v_t.status);
  v_assign uuid := coalesce(p_assignee_id, v_t.assignee_id);
begin
  if not v_lock.is_agent then
    raise exception 'Not allowed: helpdesk.%', v_t.team using errcode = 'AT403';
  end if;
  if v_t.status = 'closed' then
    raise exception 'ticket_closed' using errcode = 'AT422';
  end if;
  if v_status = 'closed' then
    raise exception 'status_invalid' using errcode = 'AT422';
  end if;
  if p_category_id is not null and not exists (
       select 1 from ticket_categories c where c.id = p_category_id and c.team = v_t.team) then
    raise exception 'category_invalid' using errcode = 'AT422';
  end if;
  if p_assignee_id is not null and not exists (
       select 1 from jsonb_array_elements(helpdesk_team_people(v_t.team)) p where (p->>'id')::uuid = p_assignee_id) then
    raise exception 'assignee_not_in_team' using errcode = 'AT422';
  end if;
  -- Someone has it once it's in progress; nobody had it means it's still open.
  if v_status = 'open' and v_assign is not null and p_status is null then
    v_status := 'in_progress';
  end if;
  if v_status in ('in_progress', 'waiting') and v_assign is null then
    v_assign := v_me;
  end if;

  update tickets t set
    status = v_status, priority = coalesce(p_priority, t.priority),
    category_id = coalesce(p_category_id, t.category_id), assignee_id = v_assign,
    resolved_at = case when v_status = 'resolved' then coalesce(t.resolved_at, now()) end,
    updated_at = now()
  where t.id = v_t.id;

  if v_assign is distinct from v_t.assignee_id then
    insert into ticket_events (ticket_id, actor_id, kind, details)
    values (v_t.id, v_me, case when v_assign = v_me and v_t.assignee_id is null then 'picked_up' else 'assigned' end,
            jsonb_build_object('to', (select u.name from employees e join users u on u.id = e.user_id where e.id = v_assign)));
  end if;
  if v_status <> v_t.status then
    insert into ticket_events (ticket_id, actor_id, kind, details)
    values (v_t.id, v_me, 'status', jsonb_build_object('from', v_t.status, 'to', v_status));
  end if;
  if p_priority is not null and p_priority <> v_t.priority then
    insert into ticket_events (ticket_id, actor_id, kind, details)
    values (v_t.id, v_me, 'priority', jsonb_build_object('from', v_t.priority, 'to', p_priority));
  end if;
  if p_category_id is not null and p_category_id <> v_t.category_id then
    insert into ticket_events (ticket_id, actor_id, kind, details)
    values (v_t.id, v_me, 'category', jsonb_build_object(
      'from', (select c.key from ticket_categories c where c.id = v_t.category_id),
      'to', (select c.key from ticket_categories c where c.id = p_category_id)));
  end if;

  return query
  select helpdesk_ref(v_t.team, v_t.number), v_t.team, v_t.subject, v_status = 'resolved' and v_t.status <> 'resolved',
         case when v_status = 'resolved' and v_t.status <> 'resolved' then
           (select coalesce(jsonb_agg(jsonb_build_object('email', u.email, 'name', u.name)), '[]'::jsonb)
            from employees e join users u on u.id = e.user_id
            where e.id = v_t.requester_id and u.status = 'active')
         else '[]'::jsonb end;
end;
$$;
