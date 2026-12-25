-- Reading assets: the list, one asset and its history, your own, and what the forms need.

-- What the viewer can do here. read_scope null: no Assets page (they still have My assets).
create or replace function asset_viewer(p_actor_id uuid)
returns table (can_manage boolean, read_scope permission_scope)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  perform app_require_actor(p_actor_id);
  return query
  select app_permission_scope(p_actor_id, 'asset.manage') is not distinct from 'all',
         app_permission_scope(p_actor_id, 'asset.read');
end;
$$;

-- Every asset the viewer can see: all of them, or (for a manager) what their team has.
create or replace function asset_list(p_actor_id uuid)
returns table (
  id             uuid,
  tag            text,
  kind           asset_kind,
  name           text,
  serial         text,
  specs          text,
  status         asset_status,
  holder         jsonb,
  assigned_on    date,
  location       text,
  warranty_until date
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
set jit = off
as $$
#variable_conflict use_column
declare
  v_scope permission_scope := app_permission_scope(p_actor_id, 'asset.read');
begin
  perform app_require_actor(p_actor_id);
  if v_scope is null then
    raise exception 'Not allowed: asset.read' using errcode = 'AT403';
  end if;

  return query
  select a.id, a.tag, a.kind, a.name, a.serial, a.specs, a.status,
         case when a.holder_id is not null then app_person_card(a.holder_id) end,
         a.assigned_on, l.name, a.warranty_until
  from assets a
  left join locations l on l.id = a.location_id
  where v_scope = 'all' or asset_can_read(p_actor_id, a.holder_id)
  order by array_position(array['laptop', 'phone', 'accessory', 'access_card', 'key']::asset_kind[],
                          a.kind),
           a.tag;
end;
$$;

-- One asset (zero rows if it doesn't exist or isn't the viewer's to see). Cost and notes only
-- for people who see every asset.
create or replace function asset_get(p_actor_id uuid, p_asset_id uuid)
returns table (
  id             uuid,
  tag            text,
  kind           asset_kind,
  name           text,
  serial         text,
  specs          text,
  status         asset_status,
  holder         jsonb,
  holder_status  employment_status,
  assigned_on    date,
  handed_with    text,
  location_id    uuid,
  location       text,
  purchased_on   date,
  cost           numeric,
  warranty_until date,
  notes          text,
  created_by     text,
  created_on     date,
  can_manage     boolean,
  sees_cost      boolean
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
set jit = off
as $$
#variable_conflict use_column
declare
  v_all boolean := app_permission_scope(p_actor_id, 'asset.read') is not distinct from 'all';
begin
  perform app_require_actor(p_actor_id);

  return query
  select a.id, a.tag, a.kind, a.name, a.serial, a.specs, a.status,
         case when a.holder_id is not null then app_person_card(a.holder_id) end,
         h.status, a.assigned_on, a.handed_with, a.location_id, l.name, a.purchased_on,
         case when v_all then a.cost end, a.warranty_until, case when v_all then a.notes end,
         cu.name, (a.created_at at time zone 'Asia/Kolkata')::date,
         app_permission_scope(p_actor_id, 'asset.manage') is not distinct from 'all', v_all
  from assets a
  left join employees h  on h.id = a.holder_id
  left join locations l  on l.id = a.location_id
  left join employees c  on c.id = a.created_by
  left join users cu     on cu.id = c.user_id
  where a.id = p_asset_id and asset_can_read(p_actor_id, a.holder_id);
end;
$$;

-- What happened to it, oldest first. Changes to cost and notes are named but their values are
-- only for people who see every asset.
create or replace function asset_history(p_actor_id uuid, p_asset_id uuid)
returns table (
  id          uuid,
  kind        asset_event_kind,
  person      jsonb,
  condition   asset_condition,
  note        text,
  changes     jsonb,
  happened_on date,
  actor_name  text
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
set jit = off
as $$
#variable_conflict use_column
declare
  v_all boolean := app_permission_scope(p_actor_id, 'asset.read') is not distinct from 'all';
begin
  perform app_require_actor(p_actor_id);
  if not exists (select 1 from assets a where a.id = p_asset_id
                 and asset_can_read(p_actor_id, a.holder_id)) then
    return;
  end if;

  return query
  select ev.id, ev.kind,
         case when ev.employee_id is not null then app_person_card(ev.employee_id) end,
         ev.condition, ev.note,
         case when v_all or ev.changes is null then ev.changes
              else (select coalesce(jsonb_object_agg(k, case when k in ('cost', 'notes')
                                                             then '[null, null]'::jsonb else v end), '{}'::jsonb)
                    from jsonb_each(ev.changes) as c(k, v)) end,
         ev.happened_on, au.name
  from asset_events ev
  left join employees ae on ae.id = ev.actor_id
  left join users au     on au.id = ae.user_id
  where ev.asset_id = p_asset_id
  order by ev.happened_on, ev.created_at;
end;
$$;

-- What the viewer has now, in use or away being repaired. No cost and no IT notes.
create or replace function asset_mine(p_actor_id uuid)
returns table (
  id             uuid,
  tag            text,
  kind           asset_kind,
  name           text,
  serial         text,
  specs          text,
  status         asset_status,
  assigned_on    date,
  handed_with    text,
  warranty_until date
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
  select a.id, a.tag, a.kind, a.name, a.serial, a.specs, a.status, a.assigned_on,
         a.handed_with, a.warranty_until
  from assets a
  where v_me is not null and a.holder_id = v_me
  order by array_position(array['laptop', 'phone', 'accessory', 'access_card', 'key']::asset_kind[],
                          a.kind),
           a.assigned_on, a.tag;
end;
$$;

-- For IT's forms: the offices, the people who can be given something (with what they have
-- now), and the next free tag of each kind.
create or replace function asset_form_options(p_actor_id uuid)
returns table (locations jsonb, people jsonb, next_tags jsonb)
language plpgsql
stable
security definer
set search_path = public, pg_temp
set jit = off
as $$
begin
  perform app_require_scope_all(p_actor_id, 'asset.manage');

  return query
  select
    coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'name', l.name) order by l.name)
              from locations l), '[]'::jsonb),
    coalesce((select jsonb_agg(jsonb_build_object(
                'id', e.id, 'name', u.name, 'title', e.title, 'location', l.name,
                'assets', (select count(*) from assets a where a.holder_id = e.id)) order by u.name)
              from employees e
              join users u on u.id = e.user_id
              left join locations l on l.id = e.location_id
              where e.status in ('preboarding', 'active') and e.archived_at is null), '[]'::jsonb),
    (select jsonb_object_agg(k.kind, asset_tag_prefix(k.kind) || '-' || lpad((coalesce(
              (select max(substring(a.tag from '[0-9]+$')::int) from assets a where a.kind = k.kind),
              0) + 1)::text, 3, '0'))
     from unnest(enum_range(null::asset_kind)) as k(kind));
end;
$$;
