-- Requests to IT: asking for something new, or reporting a problem with something you have.

-- Files a request. Returns it, the asset it's about (for a problem), and the IT people to tell: the app emails them. Only the server
-- sees the addresses; the browser gets the id.
create or replace function asset_request_create(
  p_actor_id   uuid,
  p_kind       asset_request_kind,
  p_asset_kind asset_kind,
  p_asset_id   uuid,
  p_details    text,
  p_reason     text
)
returns table (request_id uuid, requester text, asset_label text, notify jsonb)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me      uuid := app_actor_employee(p_actor_id);
  v_details text := btrim(coalesce(p_details, ''));
  v_reason  text := nullif(btrim(coalesce(p_reason, '')), '');
  v_id      uuid;
begin
  perform app_require_actor(p_actor_id);
  if v_me is null then
    raise exception 'Not allowed: asset.request' using errcode = 'AT403';
  end if;
  if v_details = '' or char_length(v_details) > 500 then
    raise exception 'details_invalid' using errcode = 'AT422';
  end if;
  if char_length(coalesce(v_reason, '')) > 300 then
    raise exception 'reason_too_long' using errcode = 'AT422';
  end if;

  if p_kind = 'new' then
    if p_asset_kind is null then
      raise exception 'kind_required' using errcode = 'AT422';
    end if;
  elsif p_kind = 'problem' then
    if not exists (select 1 from assets a where a.id = p_asset_id and a.holder_id = v_me) then
      raise exception 'asset_not_yours' using errcode = 'AT422';
    end if;
    if exists (select 1 from asset_requests r where r.asset_id = p_asset_id
               and r.kind = 'problem' and r.status = 'waiting') then
      raise exception 'already_reported' using errcode = 'AT422';
    end if;
  else
    raise exception 'kind_required' using errcode = 'AT422';
  end if;

  insert into asset_requests (employee_id, kind, asset_kind, asset_id, details, reason)
  values (v_me, p_kind, case when p_kind = 'new' then p_asset_kind end,
          case when p_kind = 'problem' then p_asset_id end, v_details,
          case when p_kind = 'new' then v_reason end)
  returning id into v_id;

  return query
  select v_id, (select u.name from users u where u.id = p_actor_id),
         (select a.tag || ' · ' || a.name from assets a where a.id = p_asset_id and p_kind = 'problem'),
         coalesce((select jsonb_agg(jsonb_build_object('email', u.email, 'name', u.name) order by u.name)
                   from users u
                   join user_roles ur on ur.user_id = u.id
                   join roles r on r.id = ur.role_id and r.key = 'it'
                   join employees e on e.user_id = u.id
                   where u.status = 'active' and u.id <> p_actor_id
                     and e.status in ('active', 'notice_period')), '[]'::jsonb);
end;
$$;

-- Takes back your own request while IT hasn't answered.
create or replace function asset_request_cancel(p_actor_id uuid, p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform app_require_actor(p_actor_id);
  update asset_requests r set status = 'cancelled'
  where r.id = p_request_id and r.employee_id = app_actor_employee(p_actor_id) and r.status = 'waiting';
  if not found then
    raise exception 'not_waiting' using errcode = 'AT422';
  end if;
end;
$$;

-- Your requests, newest first: the last 180 days, and anything still waiting.
create or replace function asset_my_requests(p_actor_id uuid)
returns table (
  id            uuid,
  kind          asset_request_kind,
  asset_kind    asset_kind,
  asset         jsonb,
  details       text,
  reason        text,
  status        asset_request_status,
  decided_by    text,
  decided_on    date,
  decision_note text,
  created_on    date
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
  select r.id, r.kind, r.asset_kind,
         case when a.id is not null then jsonb_build_object('id', a.id, 'tag', a.tag, 'name', a.name) end,
         r.details, r.reason, r.status, du.name,
         (r.decided_at at time zone 'Asia/Kolkata')::date, r.decision_note,
         (r.created_at at time zone 'Asia/Kolkata')::date
  from asset_requests r
  left join assets a     on a.id = r.asset_id
  left join employees d  on d.id = r.decided_by
  left join users du     on du.id = d.user_id
  where r.employee_id = app_actor_employee(p_actor_id)
    and (r.status = 'waiting' or r.created_at > now() - interval '180 days')
    and r.status <> 'cancelled'
  order by r.status = 'waiting' desc, r.created_at desc;
end;
$$;

-- IT's list: everything waiting (oldest first), then what was answered in the last 60 days.
create or replace function asset_request_list(p_actor_id uuid)
returns table (
  id            uuid,
  person        jsonb,
  location      text,
  kind          asset_request_kind,
  asset_kind    asset_kind,
  asset         jsonb,
  details       text,
  reason        text,
  status        asset_request_status,
  decided_by    text,
  decided_on    date,
  decision_note text,
  created_on    date
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
set jit = off
as $$
#variable_conflict use_column
begin
  perform app_require_scope_all(p_actor_id, 'asset.manage');
  return query
  select r.id, app_person_card(r.employee_id), l.name, r.kind, r.asset_kind,
         case when a.id is not null then jsonb_build_object('id', a.id, 'tag', a.tag, 'name', a.name) end,
         r.details, r.reason, r.status, du.name,
         (r.decided_at at time zone 'Asia/Kolkata')::date, r.decision_note,
         (r.created_at at time zone 'Asia/Kolkata')::date
  from asset_requests r
  join employees e       on e.id = r.employee_id
  left join locations l  on l.id = e.location_id
  left join assets a     on a.id = r.asset_id
  left join employees d  on d.id = r.decided_by
  left join users du     on du.id = d.user_id
  where r.status = 'waiting'
     or (r.status in ('done', 'declined') and r.decided_at > now() - interval '60 days')
  order by r.status = 'waiting' desc,
           case when r.status = 'waiting' then r.created_at end,
           r.decided_at desc;
end;
$$;

-- IT answers a request:
--   'give'     (new)     hands them p_asset_id from stock
--   'repair'   (problem) sends their asset to repair; it comes back to them
--   'handled'  (problem) sorted without a repair; p_note says how
--   'decline'  (either)  with a reason in p_note
create or replace function asset_request_decide(
  p_actor_id   uuid,
  p_request_id uuid,
  p_decision   text,
  p_asset_id   uuid,
  p_note       text,
  p_today      date
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_req  asset_requests;
  v_note text := asset_clean_note(p_note);
begin
  perform app_require_scope_all(p_actor_id, 'asset.manage');
  select * into v_req from asset_requests r where r.id = p_request_id for update;
  if v_req.id is null then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  if v_req.status <> 'waiting' then
    raise exception 'not_waiting' using errcode = 'AT422';
  end if;

  if p_decision = 'give' and v_req.kind = 'new' then
    if not exists (select 1 from assets a where a.id = p_asset_id and a.kind = v_req.asset_kind) then
      raise exception 'wrong_kind' using errcode = 'AT422';
    end if;
    perform asset_assign(p_actor_id, p_asset_id, v_req.employee_id, p_today, null,
                         coalesce(v_note, 'Asked for: ' || left(v_req.details, 200)), p_today);
    update asset_requests r set asset_id = p_asset_id where r.id = v_req.id;
  elsif p_decision = 'repair' and v_req.kind = 'problem' then
    if not exists (select 1 from assets a where a.id = v_req.asset_id and a.holder_id = v_req.employee_id) then
      raise exception 'asset_not_with_them' using errcode = 'AT422';
    end if;
    perform asset_change_status(p_actor_id, v_req.asset_id, 'repair', p_today,
                                coalesce(v_note, left(v_req.details, 300)), p_today);
  elsif p_decision = 'handled' and v_req.kind = 'problem' then
    null;
  elsif p_decision = 'decline' then
    if v_note is null then
      raise exception 'note_required' using errcode = 'AT422';
    end if;
  else
    raise exception 'decision_invalid' using errcode = 'AT422';
  end if;

  update asset_requests r
  set status = case when p_decision = 'decline' then 'declined' else 'done' end::asset_request_status,
      decided_by = app_actor_employee(p_actor_id), decided_at = now(), decision_note = v_note
  where r.id = v_req.id;
end;
$$;
