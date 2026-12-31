-- The knowledge base. A space's editors are the people who answer its team's tickets
-- (helpdesk.<team>) and admins (knowledge.manage); everyone else reads what's published and
-- meant for them. Article bodies arrive already cleaned by the app (only safe HTML).

create or replace function kb_can_edit(p_actor_id uuid, p_space ticket_team)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select helpdesk_is_agent(p_actor_id, p_space)
      or app_permission_scope(p_actor_id, 'knowledge.manage') is not distinct from 'all';
$$;
revoke execute on function kb_can_edit(uuid, ticket_team) from public, app_exec;

-- Is this employee in the entry's audience?
create or replace function kb_for(p_entry_id uuid, p_employee_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select k.audience_all or exists (
    select 1 from kb_audience x join employees e on e.id = p_employee_id
    where x.entry_id = k.id
      and ((x.kind = 'department' and x.ref_id = e.department_id)
        or (x.kind = 'location' and x.ref_id = e.location_id)
        or (x.kind = 'team' and x.ref_id = e.team_id)))
  from kb_entries k where k.id = p_entry_id;
$$;
revoke execute on function kb_for(uuid, uuid) from public, app_exec;

-- May this person read the entry? Readers: published and meant for them. Editors: anything in
-- their space.
create or replace function kb_can_read(p_actor_id uuid, p_entry_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select kb_can_edit(p_actor_id, k.space)
      or (k.published_at is not null and kb_for(k.id, app_actor_employee(p_actor_id)))
  from kb_entries k where k.id = p_entry_id;
$$;
revoke execute on function kb_can_read(uuid, uuid) from public, app_exec;

create or replace function kb_audience_json(p_entry_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(jsonb_agg(jsonb_build_object('kind', x.kind, 'id', x.ref_id,
           'name', coalesce(d.name, l.name, t.name)) order by x.kind, coalesce(d.name, l.name, t.name)),
           '[]'::jsonb)
  from kb_audience x
  left join departments d on x.kind = 'department' and d.id = x.ref_id
  left join locations l   on x.kind = 'location' and l.id = x.ref_id
  left join teams t       on x.kind = 'team' and t.id = x.ref_id
  where x.entry_id = p_entry_id;
$$;
revoke execute on function kb_audience_json(uuid) from public, app_exec;

-- When the next review is due.
create or replace function kb_review_due(p_entry kb_entries)
returns date
language sql
immutable
set search_path = public, pg_temp
as $$
  select case when p_entry.reviewed_on is not null
              then (p_entry.reviewed_on + make_interval(months => p_entry.review_months))::date end;
$$;
revoke execute on function kb_review_due(kb_entries) from public, app_exec;

-- ---------------------------------------------------------------------------------------------
-- Reading
-- ---------------------------------------------------------------------------------------------

-- The four spaces: what each holds for this person, and whether they can write in it.
create or replace function kb_spaces(p_actor_id uuid)
returns table (space ticket_team, articles integer, faqs integer, files integer, can_edit boolean)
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
  select s.space,
         count(k.id) filter (where k.kind = 'article')::int,
         count(k.id) filter (where k.kind = 'faq')::int,
         count(k.id) filter (where k.kind = 'file')::int,
         kb_can_edit(p_actor_id, s.space)
  from unnest(enum_range(null::ticket_team)) as s(space)
  left join kb_entries k on k.space = s.space and k.published_at is not null and kb_for(k.id, v_me)
  group by s.space
  order by s.space;
end;
$$;

-- A space's entries. Readers get what's published and meant for them; editors get everything,
-- drafts included. state: draft, published or review (the review date has passed).
create or replace function kb_list(p_actor_id uuid, p_space ticket_team)
returns table (
  id uuid, kind kb_kind, title text, answer text, state text, has_draft boolean,
  owner text, owner_id uuid, audience_all boolean, audience jsonb, review_months integer,
  reviewed_on date, review_due date, helpful integer, not_helpful integer, reads integer,
  files integer, words integer, updated_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me   uuid := app_actor_employee(p_actor_id);
  v_edit boolean := kb_can_edit(p_actor_id, p_space);
  v_today date := att_local_today();
begin
  perform app_require_actor(p_actor_id);
  return query
  select k.id, k.kind, k.title, case when k.kind = 'faq' then k.body end,
         case when k.published_at is null then 'draft'
              when kb_review_due(k) <= v_today then 'review'
              else 'published' end,
         k.draft_title is not null,
         ou.name, k.owner_id, k.audience_all, kb_audience_json(k.id), k.review_months,
         k.reviewed_on, kb_review_due(k),
         (select count(*)::int from kb_votes v where v.entry_id = k.id and v.helpful),
         (select count(*)::int from kb_votes v where v.entry_id = k.id and not v.helpful),
         (select count(*)::int from kb_reads r where r.entry_id = k.id and r.day > v_today - 30),
         (select count(*)::int from kb_files f where f.entry_id = k.id),
         coalesce(array_length(regexp_split_to_array(btrim(k.body_text), '\s+'), 1), 0),
         k.updated_at
  from kb_entries k
  join employees oe on oe.id = k.owner_id
  join users ou on ou.id = oe.user_id
  where k.space = p_space
    and (v_edit or (k.published_at is not null and kb_for(k.id, v_me)))
  order by k.kind, k.title;
end;
$$;

-- The home page's lists: what's most read this month, and what changed lately.
create or replace function kb_feed(p_actor_id uuid, p_which text)
returns table (id uuid, space ticket_team, kind kb_kind, title text, reads integer,
               helpful integer, votes integer, published_at timestamptz, by_name text)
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
  select k.id, k.space, k.kind, k.title,
         (select count(*)::int from kb_reads r where r.entry_id = k.id and r.day > v_today - 30) as reads,
         (select count(*)::int from kb_votes v where v.entry_id = k.id and v.helpful),
         (select count(*)::int from kb_votes v where v.entry_id = k.id),
         lv.published_at, lu.name
  from kb_entries k
  left join kb_versions lv on lv.entry_id = k.id and lv.version = k.version
  left join employees le on le.id = lv.published_by
  left join users lu on lu.id = le.user_id
  where k.published_at is not null and kb_for(k.id, v_me)
  order by case when p_which = 'popular'
                then (select count(*) from kb_reads r where r.entry_id = k.id and r.day > v_today - 30) end
                desc nulls last,
           lv.published_at desc nulls last
  limit 6;
end;
$$;

-- One entry to read. Counts the read (once a day per person).
create or replace function kb_get(p_actor_id uuid, p_id uuid)
returns table (
  id uuid, space ticket_team, kind kb_kind, title text, body text, words integer,
  owner text, version integer, reviewed_on date, review_due date, published boolean,
  has_draft boolean, can_edit boolean, policy_id uuid, policy_title text, files jsonb,
  my_vote boolean, helpful integer, not_helpful integer, audience_all boolean, audience jsonb
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me uuid := app_actor_employee(p_actor_id);
begin
  perform app_require_actor(p_actor_id);
  if not coalesce(kb_can_read(p_actor_id, p_id), false) then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  insert into kb_reads (entry_id, employee_id, day)
  select p_id, v_me, att_local_today()
  from kb_entries k where k.id = p_id and k.published_at is not null
  on conflict do nothing;
  return query
  select k.id, k.space, k.kind, k.title, k.body,
         coalesce(array_length(regexp_split_to_array(btrim(k.body_text), '\s+'), 1), 0),
         ou.name, k.version, k.reviewed_on, kb_review_due(k), k.published_at is not null,
         k.draft_title is not null, kb_can_edit(p_actor_id, k.space), p.id, p.title,
         coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'name', f.file_name,
                                                       'size', f.size_bytes) order by f.added_at)
                   from kb_files f where f.entry_id = k.id), '[]'::jsonb),
         (select v.helpful from kb_votes v where v.entry_id = k.id and v.employee_id = v_me),
         (select count(*)::int from kb_votes v where v.entry_id = k.id and v.helpful),
         (select count(*)::int from kb_votes v where v.entry_id = k.id and not v.helpful),
         k.audience_all, kb_audience_json(k.id)
  from kb_entries k
  join employees oe on oe.id = k.owner_id
  join users ou on ou.id = oe.user_id
  left join policies p on p.id = k.policy_id and p.retired_at is null
  where k.id = p_id;
end;
$$;

-- An entry as its editor works on it: the unpublished draft if there is one.
create or replace function kb_edit_get(p_actor_id uuid, p_id uuid)
returns table (
  id uuid, space ticket_team, kind kb_kind, title text, body text, published boolean,
  version integer, policy_id uuid, owner_id uuid, audience_all boolean, audience jsonb,
  review_months integer, files jsonb
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  if not exists (select 1 from kb_entries k where k.id = p_id and kb_can_edit(p_actor_id, k.space)) then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  return query
  select k.id, k.space, k.kind, coalesce(k.draft_title, k.title), coalesce(k.draft_body, k.body),
         k.published_at is not null, k.version, k.policy_id, k.owner_id, k.audience_all,
         kb_audience_json(k.id), k.review_months,
         coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'name', f.file_name,
                                                       'size', f.size_bytes) order by f.added_at)
                   from kb_files f where f.entry_id = k.id), '[]'::jsonb)
  from kb_entries k where k.id = p_id;
end;
$$;

-- Published versions, newest first: for the space's editors.
create or replace function kb_versions_list(p_actor_id uuid, p_id uuid)
returns table (version integer, title text, note text, by_name text, published_at timestamptz)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  if not exists (select 1 from kb_entries k where k.id = p_id and kb_can_edit(p_actor_id, k.space)) then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  return query
  select v.version, v.title, v.note, u.name, v.published_at
  from kb_versions v
  join employees e on e.id = v.published_by
  join users u on u.id = e.user_id
  where v.entry_id = p_id
  order by v.version desc;
end;
$$;

-- Active policies, to link an entry to.
create or replace function kb_policy_options(p_actor_id uuid)
returns table (id uuid, title text)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  return query select p.id, p.title from policies p where p.retired_at is null order by p.title;
end;
$$;

-- People who can own a space's entries: its editors.
create or replace function kb_owner_options(p_actor_id uuid, p_space ticket_team)
returns table (id uuid, name text)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  if not kb_can_edit(p_actor_id, p_space) then
    raise exception 'forbidden' using errcode = 'AT403';
  end if;
  return query
  select e.id, u.name
  from employees e join users u on u.id = e.user_id
  where u.status = 'active' and e.status in ('active', 'notice_period')
    and kb_can_edit(u.id, p_space)
  order by u.name;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Writing
-- ---------------------------------------------------------------------------------------------

-- Creates (p_id null) or saves an entry. p_publish false saves a draft: before the first
-- publish it's the entry itself (hidden), after it a separate draft that readers don't see.
-- p_publish true makes it live as a new version and counts as a review.
create or replace function kb_save(
  p_actor_id      uuid,
  p_id            uuid,
  p_space         ticket_team,
  p_kind          kb_kind,
  p_title         text,
  p_body          text,
  p_body_text     text,
  p_policy_id     uuid,
  p_owner_id      uuid,
  p_all           boolean,
  p_audience      jsonb,
  p_review_months integer,
  p_note          text,
  p_publish       boolean
)
returns table (id uuid, version integer)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me    uuid := app_actor_employee(p_actor_id);
  v_old   kb_entries;
  v_id    uuid;
  v_title text := btrim(coalesce(p_title, ''));
  v_body  text := coalesce(p_body, '');
  v_text  text := btrim(coalesce(p_body_text, ''));
  v_note  text := btrim(coalesce(p_note, ''));
  v_aud   jsonb := case when p_all then '[]'::jsonb else coalesce(p_audience, '[]'::jsonb) end;
  v_space ticket_team := p_space;
  v_kind  kb_kind := p_kind;
  v_ver   integer;
begin
  perform app_require_actor(p_actor_id);
  if p_id is not null then
    select * into v_old from kb_entries k where k.id = p_id for update;
    if v_old.id is null then
      raise exception 'not_found' using errcode = 'AT422';
    end if;
    -- An entry stays in its space and keeps its kind.
    v_space := v_old.space;
    v_kind := v_old.kind;
  end if;
  if v_space is null or not kb_can_edit(p_actor_id, v_space) then
    raise exception 'forbidden' using errcode = 'AT403';
  end if;
  if char_length(v_title) = 0 or char_length(v_title) > 160 then
    raise exception 'invalid_title' using errcode = 'AT422';
  end if;
  if v_kind = 'faq' then
    v_body := btrim(v_body);
    v_text := v_body;
    if char_length(v_body) = 0 or char_length(v_body) > 2000 then
      raise exception 'invalid_answer' using errcode = 'AT422';
    end if;
  elsif char_length(v_body) > 200000 or char_length(v_text) > 100000 then
    raise exception 'body_too_long' using errcode = 'AT422';
  end if;
  if p_publish and v_kind = 'article' and char_length(v_text) = 0 then
    raise exception 'empty_body' using errcode = 'AT422';
  end if;
  if char_length(v_note) > 200 then
    raise exception 'note_too_long' using errcode = 'AT422';
  end if;
  if p_review_months is null or p_review_months not in (1, 3, 6, 12) then
    raise exception 'invalid_review' using errcode = 'AT422';
  end if;
  if p_policy_id is not null
     and not exists (select 1 from policies p where p.id = p_policy_id and p.retired_at is null) then
    raise exception 'invalid_policy' using errcode = 'AT422';
  end if;
  if p_owner_id is not null and not exists (
       select 1 from employees e join users u on u.id = e.user_id
       where e.id = p_owner_id and u.status = 'active' and kb_can_edit(u.id, v_space)) then
    raise exception 'invalid_owner' using errcode = 'AT422';
  end if;
  if not p_all and jsonb_array_length(v_aud) = 0 then
    raise exception 'no_audience' using errcode = 'AT422';
  end if;
  if jsonb_typeof(v_aud) <> 'array' or jsonb_array_length(v_aud) > 50 or exists (
       select 1 from jsonb_to_recordset(v_aud) as x(kind text, id uuid)
       where x.kind is null or x.id is null
          or x.kind not in ('department', 'location', 'team')
          or (x.kind = 'department' and not exists (select 1 from departments d where d.id = x.id))
          or (x.kind = 'location' and not exists (select 1 from locations l where l.id = x.id))
          or (x.kind = 'team' and not exists (select 1 from teams t where t.id = x.id))) then
    raise exception 'invalid_audience' using errcode = 'AT422';
  end if;

  if p_id is null then
    insert into kb_entries (space, kind, title, body, body_text, policy_id, owner_id,
                            audience_all, review_months, created_by)
    values (v_space, v_kind, v_title, v_body, v_text, p_policy_id, coalesce(p_owner_id, v_me),
            p_all, p_review_months, v_me)
    returning kb_entries.id into v_id;
    select * into v_old from kb_entries k where k.id = v_id;
  else
    v_id := p_id;
    update kb_entries k
    set policy_id = p_policy_id, owner_id = coalesce(p_owner_id, k.owner_id), audience_all = p_all,
        review_months = p_review_months, updated_at = now(),
        -- Before the first publish the entry is the draft; after it, the draft sits beside it.
        title = case when k.published_at is null then v_title else k.title end,
        body = case when k.published_at is null then v_body else k.body end,
        body_text = case when k.published_at is null then v_text else k.body_text end,
        draft_title = case when k.published_at is null then null else v_title end,
        draft_body = case when k.published_at is null then null else v_body end,
        draft_body_text = case when k.published_at is null then null else v_text end
    where k.id = v_id;
  end if;

  delete from kb_audience x where x.entry_id = v_id;
  insert into kb_audience (entry_id, kind, ref_id)
  select distinct v_id, x.kind, x.id from jsonb_to_recordset(v_aud) as x(kind text, id uuid);

  if p_publish then
    if v_kind = 'file' and not exists (select 1 from kb_files f where f.entry_id = v_id) then
      raise exception 'needs_file' using errcode = 'AT422';
    end if;
    update kb_entries k
    set title = v_title, body = v_body, body_text = v_text,
        draft_title = null, draft_body = null, draft_body_text = null,
        version = k.version + 1, published_at = coalesce(k.published_at, now()),
        reviewed_on = att_local_today(), review_told_at = null, updated_at = now()
    where k.id = v_id
    returning k.version into v_ver;
    insert into kb_versions (entry_id, version, title, body, body_text, note, published_by)
    values (v_id, v_ver, v_title, v_body, v_text, v_note, v_me);
    perform notify_done('kb:' || v_id || ':review');
  else
    select k.version into v_ver from kb_entries k where k.id = v_id;
  end if;

  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (p_actor_id,
          case when p_publish then 'kb.published' when p_id is null then 'kb.created' else 'kb.drafted' end,
          'kb_entry', v_id, jsonb_build_object('version', v_ver));
  return query select v_id, v_ver;
end;
$$;

-- Publishes an earlier version again, as a new version.
create or replace function kb_restore(p_actor_id uuid, p_id uuid, p_version integer)
returns table (version integer)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me  uuid := app_actor_employee(p_actor_id);
  v_old kb_versions;
  v_ver integer;
begin
  perform app_require_actor(p_actor_id);
  if not exists (select 1 from kb_entries k where k.id = p_id and kb_can_edit(p_actor_id, k.space)) then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  select * into v_old from kb_versions v where v.entry_id = p_id and v.version = p_version;
  if v_old.entry_id is null then
    raise exception 'no_version' using errcode = 'AT422';
  end if;
  update kb_entries k
  set title = v_old.title, body = v_old.body, body_text = v_old.body_text,
      draft_title = null, draft_body = null, draft_body_text = null,
      version = k.version + 1, reviewed_on = att_local_today(), review_told_at = null,
      updated_at = now()
  where k.id = p_id
  returning k.version into v_ver;
  insert into kb_versions (entry_id, version, title, body, body_text, note, published_by)
  values (p_id, v_ver, v_old.title, v_old.body, v_old.body_text,
          'Restored version ' || p_version, v_me);
  perform notify_done('kb:' || p_id || ':review');
  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (p_actor_id, 'kb.restored', 'kb_entry', p_id, jsonb_build_object('from', p_version, 'version', v_ver));
  return query select v_ver;
end;
$$;

-- Throws away an unpublished draft (after the first publish).
create or replace function kb_discard_draft(p_actor_id uuid, p_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform app_require_actor(p_actor_id);
  if not exists (select 1 from kb_entries k where k.id = p_id and kb_can_edit(p_actor_id, k.space)) then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  update kb_entries k set draft_title = null, draft_body = null, draft_body_text = null
  where k.id = p_id;
end;
$$;

-- Still right as it is: counts as a review.
create or replace function kb_mark_reviewed(p_actor_id uuid, p_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform app_require_actor(p_actor_id);
  if not exists (select 1 from kb_entries k
                 where k.id = p_id and k.published_at is not null and kb_can_edit(p_actor_id, k.space)) then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  update kb_entries k set reviewed_on = att_local_today(), review_told_at = null where k.id = p_id;
  perform notify_done('kb:' || p_id || ':review');
  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (p_actor_id, 'kb.reviewed', 'kb_entry', p_id, '{}'::jsonb);
end;
$$;

create or replace function kb_delete(p_actor_id uuid, p_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform app_require_actor(p_actor_id);
  if not exists (select 1 from kb_entries k where k.id = p_id and kb_can_edit(p_actor_id, k.space)) then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  -- The files go with it: the cleanup job removes expired uploads from storage.
  update uploads u set status = 'expired'
  where u.id in (select f.upload_id from kb_files f where f.entry_id = p_id);
  perform notify_done('kb:' || p_id || ':review');
  delete from kb_entries k where k.id = p_id;
  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (p_actor_id, 'kb.deleted', 'kb_entry', p_id, '{}'::jsonb);
end;
$$;

-- "Was this helpful?": one vote per person, changeable; null takes it back.
create or replace function kb_vote(p_actor_id uuid, p_id uuid, p_helpful boolean)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_me uuid := app_actor_employee(p_actor_id);
begin
  perform app_require_actor(p_actor_id);
  if not exists (select 1 from kb_entries k where k.id = p_id and k.published_at is not null)
     or not coalesce(kb_can_read(p_actor_id, p_id), false) then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  if p_helpful is null then
    delete from kb_votes v where v.entry_id = p_id and v.employee_id = v_me;
  else
    insert into kb_votes (entry_id, employee_id, helpful) values (p_id, v_me, p_helpful)
    on conflict (entry_id, employee_id) do update set helpful = excluded.helpful, voted_at = now();
  end if;
end;
$$;

-- Files: attach finished uploads (the editor's own, still pending) to an entry.
-- p_files: [{upload_id, name, size}]. At most 10 per entry.
create or replace function kb_files_add(p_actor_id uuid, p_id uuid, p_files jsonb)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_me    uuid := app_actor_employee(p_actor_id);
  v_count integer := jsonb_array_length(coalesce(p_files, '[]'::jsonb));
begin
  perform app_require_actor(p_actor_id);
  if not exists (select 1 from kb_entries k where k.id = p_id and kb_can_edit(p_actor_id, k.space)) then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  if v_count = 0 then
    return;
  end if;
  if v_count + (select count(*) from kb_files f where f.entry_id = p_id) > 10 then
    raise exception 'too_many_files' using errcode = 'AT422';
  end if;
  if (select count(*) from (
        select 1 from uploads u
        join jsonb_to_recordset(p_files) as f(upload_id uuid, name text, size int) on f.upload_id = u.id
        where u.owner_id = v_me and u.status = 'pending'
        for update of u) mine) <> v_count then
    raise exception 'invalid_upload' using errcode = 'AT422';
  end if;
  insert into kb_files (entry_id, upload_id, file_name, size_bytes)
  select p_id, f.upload_id,
         left(coalesce(nullif(regexp_replace(btrim(f.name), '[\\/\x00-\x1f]', '_', 'g'), ''), 'file'), 160),
         greatest(f.size, 1)
  from jsonb_to_recordset(p_files) as f(upload_id uuid, name text, size int);
  update uploads u set status = 'attached'
  where u.id in (select f.upload_id from jsonb_to_recordset(p_files) as f(upload_id uuid, name text, size int));
end;
$$;

create or replace function kb_file_remove(p_actor_id uuid, p_file_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_upload uuid;
begin
  perform app_require_actor(p_actor_id);
  select f.upload_id into v_upload
  from kb_files f join kb_entries k on k.id = f.entry_id
  where f.id = p_file_id and kb_can_edit(p_actor_id, k.space);
  if v_upload is null then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  delete from kb_files f where f.id = p_file_id;
  update uploads u set status = 'expired' where u.id = v_upload;
end;
$$;

-- Where a file is kept, for someone who may read its entry.
create or replace function kb_file(p_actor_id uuid, p_file_id uuid)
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
  select u.storage_key, f.file_name, u.content_type
  from kb_files f join uploads u on u.id = f.upload_id
  where f.id = p_file_id and coalesce(kb_can_read(p_actor_id, f.entry_id), false);
end;
$$;

-- Keeps a finished picture upload for a space's articles.
create or replace function kb_image_add(p_actor_id uuid, p_space ticket_team, p_upload_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_me uuid := app_actor_employee(p_actor_id);
begin
  perform app_require_actor(p_actor_id);
  if not kb_can_edit(p_actor_id, p_space) then
    raise exception 'forbidden' using errcode = 'AT403';
  end if;
  update uploads u set status = 'attached'
  where u.id = p_upload_id and u.owner_id = v_me and u.status = 'pending'
    and u.content_type like 'image/%';
  if not found then
    raise exception 'invalid_upload' using errcode = 'AT422';
  end if;
  insert into kb_images (upload_id, space) values (p_upload_id, p_space);
end;
$$;

-- Where an article picture is kept. Any signed-in person may see knowledge base pictures: the
-- link is an unguessable id that only appears inside articles.
create or replace function kb_image(p_actor_id uuid, p_upload_id uuid)
returns table (storage_key text, content_type text)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  return query
  select u.storage_key, u.content_type
  from kb_images i join uploads u on u.id = i.upload_id
  where i.upload_id = p_upload_id;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- The daily job
-- ---------------------------------------------------------------------------------------------

-- Tells owners when an entry's review is due (once, until it's reviewed). p_today: for tests;
-- null is today.
create or replace function job_kb_reviews(p_today date)
returns table (told integer)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_today date := coalesce(p_today, att_local_today());
  v_count integer := 0;
  v_k     kb_entries;
begin
  for v_k in
    select * from kb_entries k
    where k.published_at is not null and k.review_told_at is null and kb_review_due(k) <= v_today
    for update skip locked
  loop
    perform notify_employee(v_k.owner_id, 'reminder', 'kb.review', 'Time to check ', v_k.title,
                            ' is still right: mark it reviewed or update it.',
                            '/knowledge/' || v_k.id, 'kb:' || v_k.id || ':review', true, false);
    update kb_entries k set review_told_at = now() where k.id = v_k.id;
    v_count := v_count + 1;
  end loop;
  return query select v_count;
end;
$$;
