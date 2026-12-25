-- Changing assets: IT only (asset.manage). Every change adds a line to the asset's history.

-- Adds an asset (p_asset_id null), optionally handing it to someone straight away, or changes
-- its details. Who has it and its status change through the other functions, not here.
create or replace function asset_save(
  p_actor_id       uuid,
  p_asset_id       uuid,
  p_kind           asset_kind,
  p_tag            text,
  p_name           text,
  p_serial         text,
  p_specs          text,
  p_location_id    uuid,
  p_purchased_on   date,
  p_cost           numeric,
  p_warranty_until date,
  p_notes          text,
  p_assign_to      uuid,
  p_assigned_on    date,
  p_handed_with    text,
  p_today          date
)
returns table (asset_id uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_tag     text := upper(btrim(coalesce(p_tag, '')));
  v_name    text := btrim(coalesce(p_name, ''));
  v_serial  text := nullif(btrim(coalesce(p_serial, '')), '');
  v_specs   text := nullif(btrim(coalesce(p_specs, '')), '');
  v_notes   text := nullif(btrim(coalesce(p_notes, '')), '');
  v_handed  text := nullif(btrim(coalesce(p_handed_with, '')), '');
  v_me      uuid := app_actor_employee(p_actor_id);
  v_id      uuid := p_asset_id;
  v_before  assets;
  v_after   assets;
  v_changes jsonb := '{}'::jsonb;
begin
  if p_asset_id is null then
    perform app_require_scope_all(p_actor_id, 'asset.manage');
  else
    v_before := asset_lock_for_change(p_actor_id, p_asset_id);
  end if;

  if p_kind is null or v_tag !~ '^(LT|PH|AC|CD|KY)-[0-9]{2,4}$'
     or split_part(v_tag, '-', 1) <> asset_tag_prefix(p_kind) then
    raise exception 'tag_invalid' using errcode = 'AT422';
  end if;
  if exists (select 1 from assets a where a.tag = v_tag and a.id is distinct from p_asset_id) then
    raise exception 'tag_taken' using errcode = 'AT422';
  end if;
  if v_name = '' or char_length(v_name) > 80 then
    raise exception 'name_invalid' using errcode = 'AT422';
  end if;
  if char_length(coalesce(v_serial, '')) > 60 then
    raise exception 'serial_too_long' using errcode = 'AT422';
  end if;
  if v_serial is not null and exists (select 1 from assets a where a.kind = p_kind
       and lower(a.serial) = lower(v_serial) and a.id is distinct from p_asset_id) then
    raise exception 'serial_taken' using errcode = 'AT422';
  end if;
  if char_length(coalesce(v_specs, '')) > 120 then
    raise exception 'specs_too_long' using errcode = 'AT422';
  end if;
  if char_length(coalesce(v_notes, '')) > 1000 then
    raise exception 'notes_too_long' using errcode = 'AT422';
  end if;
  if p_location_id is not null and not exists (select 1 from locations l where l.id = p_location_id) then
    raise exception 'location_not_found' using errcode = 'AT422';
  end if;
  if p_cost is not null and (p_cost < 0 or p_cost >= 10000000000) then
    raise exception 'cost_invalid' using errcode = 'AT422';
  end if;
  if p_purchased_on is not null and p_purchased_on > p_today then
    raise exception 'purchased_in_future' using errcode = 'AT422';
  end if;
  if p_warranty_until is not null and p_purchased_on is not null and p_warranty_until < p_purchased_on then
    raise exception 'warranty_before_purchase' using errcode = 'AT422';
  end if;

  if v_id is null then
    if p_assign_to is not null then
      if not exists (select 1 from employees e where e.id = p_assign_to
                     and e.status in ('preboarding', 'active') and e.archived_at is null) then
        raise exception 'employee_not_active' using errcode = 'AT422';
      end if;
      perform asset_check_day(p_assigned_on, p_today);
      if char_length(coalesce(v_handed, '')) > 120 then
        raise exception 'handed_with_too_long' using errcode = 'AT422';
      end if;
    end if;

    insert into assets (tag, kind, name, serial, specs, location_id, status, holder_id, assigned_on,
                        handed_with, purchased_on, cost, warranty_until, notes, created_by)
    values (v_tag, p_kind, v_name, v_serial, v_specs, p_location_id,
            case when p_assign_to is null then 'in_stock' else 'in_use' end::asset_status,
            p_assign_to, case when p_assign_to is not null then p_assigned_on end,
            case when p_assign_to is not null then v_handed end,
            p_purchased_on, p_cost, p_warranty_until, v_notes, v_me)
    returning id into v_id;

    insert into asset_events (asset_id, kind, happened_on, actor_id)
    values (v_id, 'added', p_today, v_me);
    if p_assign_to is not null then
      insert into asset_events (asset_id, kind, employee_id, note, happened_on, actor_id)
      values (v_id, 'assigned', p_assign_to,
              case when v_handed is not null then 'With ' || v_handed end, p_assigned_on, v_me);
    end if;
  else
    update assets a
    set tag = v_tag, kind = p_kind, name = v_name, serial = v_serial, specs = v_specs,
        location_id = p_location_id, purchased_on = p_purchased_on, cost = p_cost,
        warranty_until = p_warranty_until, notes = v_notes, updated_at = now()
    where a.id = v_id
    returning * into v_after;

    select coalesce(jsonb_object_agg(f.field, jsonb_build_array(f.before, f.after)), '{}'::jsonb)
    into v_changes
    from (values
      ('tag', to_jsonb(v_before.tag), to_jsonb(v_after.tag)),
      ('kind', to_jsonb(v_before.kind), to_jsonb(v_after.kind)),
      ('name', to_jsonb(v_before.name), to_jsonb(v_after.name)),
      ('serial', to_jsonb(v_before.serial), to_jsonb(v_after.serial)),
      ('specs', to_jsonb(v_before.specs), to_jsonb(v_after.specs)),
      ('location', to_jsonb((select l.name from locations l where l.id = v_before.location_id)),
                   to_jsonb((select l.name from locations l where l.id = v_after.location_id))),
      ('purchased_on', to_jsonb(v_before.purchased_on), to_jsonb(v_after.purchased_on)),
      ('cost', to_jsonb(v_before.cost), to_jsonb(v_after.cost)),
      ('warranty_until', to_jsonb(v_before.warranty_until), to_jsonb(v_after.warranty_until)),
      -- Notes can be long: the history only says they changed.
      ('notes', case when v_before.notes is distinct from v_after.notes then 'null'::jsonb end,
                case when v_before.notes is distinct from v_after.notes then 'null'::jsonb end)
    ) as f(field, before, after)
    where f.before is distinct from f.after or (f.field = 'notes' and f.before is not null);

    if v_changes <> '{}'::jsonb then
      insert into asset_events (asset_id, kind, changes, happened_on, actor_id)
      values (v_id, 'updated', v_changes, p_today, v_me);
    end if;
  end if;

  return query select v_id;
end;
$$;

-- Hands an asset from stock to someone.
create or replace function asset_assign(
  p_actor_id    uuid,
  p_asset_id    uuid,
  p_employee_id uuid,
  p_on          date,
  p_handed_with text,
  p_note        text,
  p_today       date
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_asset  assets := asset_lock_for_change(p_actor_id, p_asset_id);
  v_handed text := nullif(btrim(coalesce(p_handed_with, '')), '');
  v_note   text := asset_clean_note(p_note);
begin
  if v_asset.status <> 'in_stock' then
    raise exception 'not_in_stock' using errcode = 'AT422';
  end if;
  if not exists (select 1 from employees e where e.id = p_employee_id
                 and e.status in ('preboarding', 'active') and e.archived_at is null) then
    raise exception 'employee_not_active' using errcode = 'AT422';
  end if;
  perform asset_check_day(p_on, p_today);
  if char_length(coalesce(v_handed, '')) > 120 then
    raise exception 'handed_with_too_long' using errcode = 'AT422';
  end if;

  update assets a
  set status = 'in_use', holder_id = p_employee_id, assigned_on = p_on, handed_with = v_handed,
      updated_at = now()
  where a.id = p_asset_id;

  insert into asset_events (asset_id, kind, employee_id, note, happened_on, actor_id)
  values (p_asset_id, 'assigned', p_employee_id,
          coalesce(v_note, case when v_handed is not null then 'With ' || v_handed end),
          p_on, app_actor_employee(p_actor_id));
end;
$$;

-- Takes an asset back from the person who has it. Its condition decides where it goes: good
-- back to stock, needing repair or damaged to repair, not returned is lost.
create or replace function asset_take_back(
  p_actor_id  uuid,
  p_asset_id  uuid,
  p_condition asset_condition,
  p_on        date,
  p_note      text,
  p_today     date
)
returns table (status asset_status)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_asset assets := asset_lock_for_change(p_actor_id, p_asset_id);
  v_note  text := asset_clean_note(p_note);
  v_next  asset_status;
begin
  if v_asset.holder_id is null then
    raise exception 'not_assigned' using errcode = 'AT422';
  end if;
  if p_condition is null then
    raise exception 'condition_required' using errcode = 'AT422';
  end if;
  perform asset_check_day(p_on, p_today);
  if p_on < v_asset.assigned_on then
    raise exception 'date_before_assigned' using errcode = 'AT422';
  end if;

  v_next := case p_condition
    when 'good' then 'in_stock'
    when 'not_returned' then 'lost'
    else 'in_repair' end;

  update assets a
  set status = v_next, holder_id = null, assigned_on = null, handed_with = null, updated_at = now()
  where a.id = p_asset_id;

  insert into asset_events (asset_id, kind, employee_id, condition, note, happened_on, actor_id)
  values (p_asset_id, case when p_condition = 'not_returned' then 'lost' else 'returned' end::asset_event_kind,
          v_asset.holder_id, p_condition, v_note, p_on, app_actor_employee(p_actor_id));

  return query select v_next;
end;
$$;

-- The other moves: 'repair' (from stock, or from the person who keeps their name on it),
-- 'repaired' (back to them, or to stock), 'retire' (no longer used) and 'found' (a lost one
-- turned up, back to stock).
create or replace function asset_change_status(
  p_actor_id uuid,
  p_asset_id uuid,
  p_action   text,
  p_on       date,
  p_note     text,
  p_today    date
)
returns table (status asset_status)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_asset assets := asset_lock_for_change(p_actor_id, p_asset_id);
  v_note  text := asset_clean_note(p_note);
  v_next  asset_status;
  v_event asset_event_kind;
begin
  perform asset_check_day(p_on, p_today);

  if p_action = 'repair' and v_asset.status in ('in_stock', 'in_use') then
    v_next := 'in_repair';
    v_event := 'sent_to_repair';
  elsif p_action = 'repaired' and v_asset.status = 'in_repair' then
    v_next := case when v_asset.holder_id is not null then 'in_use' else 'in_stock' end;
    v_event := 'back_from_repair';
  elsif p_action = 'retire' and v_asset.status in ('in_stock', 'in_repair') then
    if v_asset.holder_id is not null then
      raise exception 'still_assigned' using errcode = 'AT422';
    end if;
    v_next := 'retired';
    v_event := 'retired';
  elsif p_action = 'found' and v_asset.status = 'lost' then
    v_next := 'in_stock';
    v_event := 'found';
  elsif p_action in ('repair', 'repaired', 'retire', 'found') then
    raise exception 'status_not_allowed' using errcode = 'AT422';
  else
    raise exception 'action_invalid' using errcode = 'AT422';
  end if;
  if v_asset.assigned_on is not null and p_on < v_asset.assigned_on then
    raise exception 'date_before_assigned' using errcode = 'AT422';
  end if;

  update assets a set status = v_next, updated_at = now() where a.id = p_asset_id;

  insert into asset_events (asset_id, kind, employee_id, note, happened_on, actor_id)
  values (p_asset_id, v_event, v_asset.holder_id, v_note, p_on, app_actor_employee(p_actor_id));

  return query select v_next;
end;
$$;
