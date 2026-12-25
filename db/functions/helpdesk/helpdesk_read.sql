-- Reading tickets: the form's options, your own tickets, a team's queue, one ticket.

-- Categories for the new-ticket form, and the teams the viewer answers.
create or replace function helpdesk_options(p_actor_id uuid)
returns table (categories jsonb, agent_teams ticket_team[])
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  perform app_require_actor(p_actor_id);
  return query
  select coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'team', c.team, 'key', c.key)
                                    order by c.team, c.sort) from ticket_categories c), '[]'::jsonb),
         coalesce((select array_agg(t order by t) from unnest(enum_range(null::ticket_team)) t
                   where helpdesk_is_agent(p_actor_id, t)), '{}'::ticket_team[]);
end;
$$;

-- Your tickets: open ones first, then closed ones from the last year. waiting_on_you: the team
-- asked you something.
create or replace function helpdesk_my_tickets(p_actor_id uuid)
returns table (
  id           uuid,
  ref          text,
  team         ticket_team,
  category     text,
  subject      text,
  status       ticket_status,
  priority     ticket_priority,
  assignee     text,
  last_by      text,
  last_by_team boolean,
  updated_at   timestamptz,
  asset_tag    text,
  rating       smallint,
  can_rate     boolean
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
  select t.id, helpdesk_ref(t.team, t.number), t.team, c.key, t.subject, t.status, t.priority,
         au.name, lu.name, lm.author_id is distinct from t.requester_id, t.updated_at, a.tag,
         t.rating, helpdesk_can_rate(t.status, t.closed_at)
  from tickets t
  join ticket_categories c on c.id = t.category_id
  left join employees ae on ae.id = t.assignee_id
  left join users au on au.id = ae.user_id
  left join assets a on a.id = t.asset_id
  left join lateral (
    select m.author_id from ticket_messages m
    where m.ticket_id = t.id and m.kind = 'reply' order by m.created_at desc limit 1
  ) lm on true
  left join employees le on le.id = lm.author_id
  left join users lu on lu.id = le.user_id
  where t.requester_id = v_me
    and (t.status <> 'closed' or t.updated_at > now() - interval '1 year')
  order by t.status in ('resolved', 'closed'), t.updated_at desc;
end;
$$;

-- A team's queue: everything not closed, and what was resolved in the last 14 days.
create or replace function helpdesk_queue(p_actor_id uuid, p_team ticket_team)
returns table (
  id         uuid,
  ref        text,
  category   text,
  subject    text,
  status     ticket_status,
  priority   ticket_priority,
  requester  jsonb,
  location   text,
  assignee   jsonb,
  asset_tag  text,
  created_at timestamptz,
  updated_at timestamptz,
  replies    int,
  first_replied_at timestamptz,
  reply_due  timestamptz,
  fix_due    timestamptz,
  rating     smallint
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
set jit = off
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  if not helpdesk_is_agent(p_actor_id, p_team) then
    raise exception 'Not allowed: helpdesk.%', p_team using errcode = 'AT403';
  end if;
  return query
  select t.id, helpdesk_ref(t.team, t.number), c.key, t.subject, t.status, t.priority,
         app_person_card(t.requester_id), l.name,
         case when t.assignee_id is not null then app_person_card(t.assignee_id) end,
         a.tag, t.created_at, t.updated_at,
         (select count(*)::int from ticket_messages m where m.ticket_id = t.id and m.kind = 'reply'),
         t.first_replied_at, d.reply_due, d.fix_due, t.rating
  from tickets t
  cross join lateral helpdesk_due(t.priority, t.created_at, t.paused_seconds, t.waiting_since, now()) d
  join ticket_categories c on c.id = t.category_id
  join employees e on e.id = t.requester_id
  left join locations l on l.id = e.location_id
  left join assets a on a.id = t.asset_id
  where t.team = p_team
    and (t.status in ('open', 'in_progress', 'waiting')
         or (t.status = 'resolved' and t.resolved_at > now() - interval '14 days'))
  order by t.status in ('resolved'), array_position(array['urgent', 'high', 'normal', 'low']::ticket_priority[], t.priority),
           t.created_at;
end;
$$;

-- One ticket (zero rows if it doesn't exist or isn't the viewer's to see).
create or replace function helpdesk_get(p_actor_id uuid, p_ticket_id uuid)
returns table (
  id              uuid,
  ref             text,
  team            ticket_team,
  category_id     uuid,
  category        text,
  subject         text,
  status          ticket_status,
  priority        ticket_priority,
  requester       jsonb,
  requester_place text,
  earlier         int,
  assignee        jsonb,
  asset           jsonb,
  created_at      timestamptz,
  first_replied_at timestamptz,
  resolved_at     timestamptz,
  is_agent        boolean,
  is_requester    boolean,
  team_people     jsonb,
  reply_due       timestamptz,
  fix_due         timestamptz,
  waiting_since   timestamptz,
  fixed_late      boolean,
  closed_at       timestamptz,
  rating          smallint,
  rating_comment  text,
  can_rate        boolean,
  move_teams      ticket_team[]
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
  select t.id, helpdesk_ref(t.team, t.number), t.team, t.category_id, c.key, t.subject, t.status,
         t.priority, app_person_card(t.requester_id), l.name,
         (select count(*)::int from tickets o where o.requester_id = t.requester_id and o.id <> t.id),
         case when t.assignee_id is not null then app_person_card(t.assignee_id) end,
         case when a.id is not null then jsonb_build_object('id', a.id, 'tag', a.tag, 'name', a.name,
                                                            'status', a.status) end,
         t.created_at, t.first_replied_at, t.resolved_at,
         helpdesk_is_agent(p_actor_id, t.team), t.requester_id = v_me,
         case when helpdesk_is_agent(p_actor_id, t.team) then
           (select coalesce(jsonb_agg(jsonb_build_object('id', p->>'id', 'name', p->>'name')), '[]'::jsonb)
            from jsonb_array_elements(helpdesk_team_people(t.team)) p)
         else '[]'::jsonb end,
         d.reply_due, d.fix_due, t.waiting_since, t.fixed_late, t.closed_at, t.rating, t.rating_comment,
         t.requester_id = v_me and helpdesk_can_rate(t.status, t.closed_at),
         case when helpdesk_is_agent(p_actor_id, t.team) then
           array(select x from unnest(enum_range(null::ticket_team)) x where x <> t.team order by x)
         else '{}'::ticket_team[] end
  from tickets t
  cross join lateral helpdesk_due(t.priority, t.created_at, t.paused_seconds, t.waiting_since, now()) d
  join ticket_categories c on c.id = t.category_id
  join employees e on e.id = t.requester_id
  left join locations l on l.id = e.location_id
  left join assets a on a.id = t.asset_id
  where t.id = p_ticket_id
    and (t.requester_id = v_me or helpdesk_is_agent(p_actor_id, t.team));
end;
$$;

-- The conversation, oldest first, with files. Internal notes only for the team.
create or replace function helpdesk_messages(p_actor_id uuid, p_ticket_id uuid)
returns table (
  id          uuid,
  kind        ticket_message_kind,
  author      jsonb,
  from_team   boolean,
  body        text,
  created_at  timestamptz,
  attachments jsonb
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_ticket tickets;
  v_agent  boolean;
begin
  perform app_require_actor(p_actor_id);
  select * into v_ticket from tickets t where t.id = p_ticket_id;
  if v_ticket.id is null then
    return;
  end if;
  v_agent := helpdesk_is_agent(p_actor_id, v_ticket.team);
  if not v_agent and v_ticket.requester_id is distinct from app_actor_employee(p_actor_id) then
    return;
  end if;
  return query
  select m.id, m.kind, case when m.author_id is not null then app_person_card(m.author_id) end,
         m.author_id is distinct from v_ticket.requester_id, m.body, m.created_at,
         coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'name', x.file_name,
                                                       'size', x.size_bytes, 'type', u.content_type)
                                    order by x.file_name)
                   from ticket_attachments x join uploads u on u.id = x.upload_id
                   where x.message_id = m.id), '[]'::jsonb)
  from ticket_messages m
  where m.ticket_id = p_ticket_id and (v_agent or m.kind = 'reply')
  order by m.created_at;
end;
$$;

-- What happened besides messages, for the team.
create or replace function helpdesk_events(p_actor_id uuid, p_ticket_id uuid)
returns table (kind text, actor text, details jsonb, created_at timestamptz)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  if not exists (select 1 from tickets t where t.id = p_ticket_id and helpdesk_is_agent(p_actor_id, t.team)) then
    return;
  end if;
  return query
  select ev.kind, u.name, ev.details, ev.created_at
  from ticket_events ev
  left join employees e on e.id = ev.actor_id
  left join users u on u.id = e.user_id
  where ev.ticket_id = p_ticket_id
  order by ev.created_at desc;
end;
$$;

-- Where a file is kept, for someone who may see it (zero rows otherwise). Files on internal
-- notes are only for the team.
create or replace function helpdesk_attachment(p_actor_id uuid, p_attachment_id uuid)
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
  select u.storage_key, x.file_name, u.content_type
  from ticket_attachments x
  join uploads u on u.id = x.upload_id
  join ticket_messages m on m.id = x.message_id
  join tickets t on t.id = m.ticket_id
  where x.id = p_attachment_id
    and (helpdesk_is_agent(p_actor_id, t.team)
         or (m.kind = 'reply' and t.requester_id = app_actor_employee(p_actor_id)));
end;
$$;
