-- Shared pieces for the asset functions. Internal: not for the app login on its own.

-- The tag prefix each kind's stickers start with.
create or replace function asset_tag_prefix(p_kind asset_kind)
returns text
language sql
immutable
set search_path = public, pg_temp
as $$
  select case p_kind
    when 'laptop' then 'LT'
    when 'phone' then 'PH'
    when 'accessory' then 'AC'
    when 'access_card' then 'CD'
    when 'key' then 'KY'
  end;
$$;
revoke execute on function asset_tag_prefix(asset_kind) from public, app_exec;

-- Can this person see the asset: asset.read for everyone, or for the people it covers (a
-- manager: their team) when one of them has it. An asset nobody has is only for 'all'.
create or replace function asset_can_read(p_actor_id uuid, p_holder_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select app_permission_scope(p_actor_id, 'asset.read') is not distinct from 'all'
      or (p_holder_id is not null and app_can_access_employee(p_actor_id, 'asset.read', p_holder_id));
$$;
revoke execute on function asset_can_read(uuid, uuid) from public, app_exec;

-- Stops a change by anyone without asset.manage, and locks the asset for it. A missing asset
-- is a rule, not a 403.
create or replace function asset_lock_for_change(p_actor_id uuid, p_asset_id uuid)
returns assets
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_asset assets;
begin
  perform app_require_scope_all(p_actor_id, 'asset.manage');
  select * into v_asset from assets a where a.id = p_asset_id for update;
  if v_asset.id is null then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  return v_asset;
end;
$$;
revoke execute on function asset_lock_for_change(uuid, uuid) from public, app_exec;

-- The date of a change: given, and not after today.
create or replace function asset_check_day(p_on date, p_today date)
returns void
language plpgsql
immutable
set search_path = public, pg_temp
as $$
begin
  if p_on is null then
    raise exception 'date_required' using errcode = 'AT422';
  end if;
  if p_on > p_today then
    raise exception 'date_in_future' using errcode = 'AT422';
  end if;
end;
$$;
revoke execute on function asset_check_day(date, date) from public, app_exec;

-- A note on a change: trimmed, empty is none, at most 300 characters.
create or replace function asset_clean_note(p_note text)
returns text
language plpgsql
immutable
set search_path = public, pg_temp
as $$
declare
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if char_length(coalesce(v_note, '')) > 300 then
    raise exception 'note_too_long' using errcode = 'AT422';
  end if;
  return v_note;
end;
$$;
revoke execute on function asset_clean_note(text) from public, app_exec;
