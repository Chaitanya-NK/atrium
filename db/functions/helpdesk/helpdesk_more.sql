-- 44B: reopening, rating, handing a ticket to another team, closing resolved tickets, and the
-- queue's numbers.

-- The person who raised it says it isn't sorted: back to the team.
create or replace function helpdesk_reopen(p_actor_id uuid, p_ticket_id uuid)
returns table (ref text, team ticket_team, subject text, notify jsonb)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_lock   record := helpdesk_lock(p_actor_id, p_ticket_id);
  v_t      tickets := v_lock.ticket;
  v_me     uuid := app_actor_employee(p_actor_id);
  v_status ticket_status;
begin
  if v_t.requester_id is distinct from v_me then
    raise exception 'not_requester' using errcode = 'AT422';
  end if;
  if v_t.status <> 'resolved' then
    raise exception 'not_resolved' using errcode = 'AT422';
  end if;
  v_status := case when v_t.assignee_id is null then 'open' else 'in_progress' end;
  update tickets t set status = v_status, resolved_at = null, updated_at = now() where t.id = v_t.id;
  insert into ticket_events (ticket_id, actor_id, kind) values (v_t.id, v_me, 'reopened');

  return query
  select helpdesk_ref(v_t.team, v_t.number), v_t.team, v_t.subject,
         (select coalesce(jsonb_agg(jsonb_build_object('email', p->>'email', 'name', p->>'name')), '[]'::jsonb)
          from jsonb_array_elements(helpdesk_team_people(v_t.team)) p
          where v_t.assignee_id is null or (p->>'id')::uuid = v_t.assignee_id);
end;
$$;

-- The person rates how it went: 1 to 5, with an optional comment. They can change it while
-- they still may rate.
create or replace function helpdesk_rate(p_actor_id uuid, p_ticket_id uuid, p_rating int, p_comment text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_lock    record := helpdesk_lock(p_actor_id, p_ticket_id);
  v_t       tickets := v_lock.ticket;
  v_comment text := nullif(btrim(coalesce(p_comment, '')), '');
begin
  if v_t.requester_id is distinct from app_actor_employee(p_actor_id) then
    raise exception 'not_requester' using errcode = 'AT422';
  end if;
  if not helpdesk_can_rate(v_t.status, v_t.closed_at) then
    raise exception 'cannot_rate' using errcode = 'AT422';
  end if;
  if p_rating is null or p_rating not between 1 and 5 then
    raise exception 'rating_invalid' using errcode = 'AT422';
  end if;
  if char_length(coalesce(v_comment, '')) > 500 then
    raise exception 'comment_too_long' using errcode = 'AT422';
  end if;
  update tickets t set rating = p_rating, rating_comment = v_comment, rated_at = now() where t.id = v_t.id;
  insert into ticket_events (ticket_id, actor_id, kind, details)
  values (v_t.id, app_actor_employee(p_actor_id), 'rated', jsonb_build_object('rating', p_rating));
end;
$$;

-- The team hands a ticket to another team: it gets that team's next number, nobody has it,
-- and it's open again. An optional note says why (internal, for the new team).
create or replace function helpdesk_move(
  p_actor_id    uuid,
  p_ticket_id   uuid,
  p_team        ticket_team,
  p_category_id uuid,
  p_note        text
)
returns table (ref text, old_ref text, subject text, requester text, notify jsonb)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_lock   record := helpdesk_lock(p_actor_id, p_ticket_id);
  v_t      tickets := v_lock.ticket;
  v_me     uuid := app_actor_employee(p_actor_id);
  v_note   text := nullif(btrim(coalesce(p_note, '')), '');
  v_number int;
begin
  if not v_lock.is_agent then
    raise exception 'Not allowed: helpdesk.%', v_t.team using errcode = 'AT403';
  end if;
  if v_t.status in ('resolved', 'closed') then
    raise exception 'ticket_closed' using errcode = 'AT422';
  end if;
  if p_team is null or p_team = v_t.team then
    raise exception 'same_team' using errcode = 'AT422';
  end if;
  if not exists (select 1 from ticket_categories c where c.id = p_category_id and c.team = p_team) then
    raise exception 'category_invalid' using errcode = 'AT422';
  end if;
  if char_length(coalesce(v_note, '')) > 5000 then
    raise exception 'body_invalid' using errcode = 'AT422';
  end if;

  update ticket_counters c set last = c.last + 1 where c.team = p_team returning c.last into v_number;
  update tickets t set team = p_team, number = v_number, category_id = p_category_id, assignee_id = null,
                       status = 'open', updated_at = now()
  where t.id = v_t.id;
  insert into ticket_events (ticket_id, actor_id, kind, details)
  values (v_t.id, v_me, 'moved', jsonb_build_object('from', helpdesk_ref(v_t.team, v_t.number),
                                                    'from_team', v_t.team, 'to_team', p_team));
  if v_note is not null then
    insert into ticket_messages (ticket_id, author_id, kind, body) values (v_t.id, v_me, 'note', v_note);
  end if;

  return query
  select helpdesk_ref(p_team, v_number), helpdesk_ref(v_t.team, v_t.number), v_t.subject,
         (select u.name from employees e join users u on u.id = e.user_id where e.id = v_t.requester_id),
         (select coalesce(jsonb_agg(jsonb_build_object('email', p->>'email', 'name', p->>'name')), '[]'::jsonb)
          from jsonb_array_elements(helpdesk_team_people(p_team)) p
          where (p->>'user_id')::uuid <> p_actor_id);
end;
$$;

-- The daily job: tickets resolved more than 7 days ago close. Returns how many.
create or replace function job_close_resolved_tickets(p_now timestamptz)
returns table (closed int)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_ids uuid[];
begin
  with done as (
    update tickets t set status = 'closed', closed_at = p_now
    where t.status = 'resolved' and t.resolved_at < p_now - interval '7 days'
    returning t.id
  )
  select coalesce(array_agg(id), '{}') into v_ids from done;
  insert into ticket_events (ticket_id, kind) select unnest(v_ids), 'closed';
  return query select cardinality(v_ids);
end;
$$;

-- The numbers at the top of a team's queue.
create or replace function helpdesk_queue_stats(p_actor_id uuid, p_team ticket_team)
returns table (
  open_now       int,
  unassigned     int,
  late           int,
  late_refs      text[],
  reply_minutes  int,
  rating         numeric,
  ratings        int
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
  with live as (
    select t.*, d.reply_due, d.fix_due
    from tickets t
    cross join lateral helpdesk_due(t.priority, t.created_at, t.paused_seconds, t.waiting_since, now()) d
    where t.team = p_team and t.status in ('open', 'in_progress', 'waiting')
  ), late as (
    select l.number from live l
    where l.status <> 'waiting'
      and ((l.first_replied_at is null and l.reply_due < now()) or l.fix_due < now())
  )
  select (select count(*)::int from live),
         (select count(*)::int from live l where l.assignee_id is null),
         (select count(*)::int from late),
         (select coalesce(array_agg(helpdesk_ref(p_team, x.number) order by x.number), '{}') from late x),
         (select (percentile_cont(0.5) within group (order by extract(epoch from t.first_replied_at - t.created_at) / 60))::int
          from tickets t where t.team = p_team and t.first_replied_at is not null
            and t.created_at > now() - interval '30 days'),
         (select round(avg(t.rating), 1) from tickets t where t.team = p_team and t.rated_at > now() - interval '30 days'),
         (select count(*)::int from tickets t where t.team = p_team and t.rated_at > now() - interval '30 days');
end;
$$;
