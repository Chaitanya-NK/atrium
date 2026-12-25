-- The first-week plan: the manager (or HR) writes a line for each of the joiner's first five
-- working days; the joiner reads it on their welcome page.

-- The dates of the first five working days: the start date, or the first weekday after it.
create or replace function onboarding_plan_dates(p_start date)
returns table (day smallint, on_date date)
language sql
immutable
set search_path = public, pg_temp
as $$
  select (row_number() over (order by d))::smallint, d::date
  from generate_series(p_start, p_start + 13, interval '1 day') as d
  where extract(isodow from d) < 6
  order by d
  limit 5;
$$;
revoke execute on function onboarding_plan_dates(date) from public, app_exec;

-- Who may read the plan: the joiner, their manager, HR. can_edit: the manager and HR.
create or replace function onboarding_plan_access(p_actor_id uuid, p_onboarding_id uuid)
returns table (can_read boolean, can_edit boolean)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select onboarding_can_manage(p_actor_id)
           or e.id = app_actor_employee(p_actor_id)
           or e.manager_id = app_actor_employee(p_actor_id),
         onboarding_can_manage(p_actor_id) or e.manager_id = app_actor_employee(p_actor_id)
  from onboardings o
  join employees e on e.id = o.employee_id
  where o.id = p_onboarding_id;
$$;
revoke execute on function onboarding_plan_access(uuid, uuid) from public, app_exec;

-- The five days, written or not (title null: nothing planned yet).
create or replace function onboarding_plan(p_actor_id uuid, p_onboarding_id uuid)
returns table (day smallint, on_date date, title text, details text, can_edit boolean)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_access record;
begin
  perform app_require_actor(p_actor_id);
  select * into v_access from onboarding_plan_access(p_actor_id, p_onboarding_id);
  if not coalesce(v_access.can_read, false) then
    raise exception 'Not allowed: onboarding plan' using errcode = 'AT403';
  end if;
  return query
  select d.day, d.on_date, p.title, p.details, v_access.can_edit
  from onboardings o
  cross join lateral onboarding_plan_dates(o.start_date) d
  left join onboarding_plan_days p on p.onboarding_id = o.id and p.day = d.day
  where o.id = p_onboarding_id
  order by d.day;
end;
$$;

-- Saves the whole plan: [{ day, title, details }]. Days left out (or with an empty title) are
-- cleared. Any day planned ticks "write the first-week plan"; an empty plan unticks it.
create or replace function onboarding_save_plan(
  p_actor_id      uuid,
  p_onboarding_id uuid,
  p_days          jsonb
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_me     uuid := app_actor_employee(p_actor_id);
  v_access record;
begin
  perform app_require_actor(p_actor_id);
  if not exists (select 1 from onboardings o where o.id = p_onboarding_id) then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  select * into v_access from onboarding_plan_access(p_actor_id, p_onboarding_id);
  if not coalesce(v_access.can_edit, false) then
    raise exception 'Not allowed: onboarding plan' using errcode = 'AT403';
  end if;
  if jsonb_typeof(coalesce(p_days, '[]'::jsonb)) <> 'array' or exists (
       select 1 from jsonb_to_recordset(coalesce(p_days, '[]'::jsonb)) as x(day int, title text, details text)
       where x.day is null or x.day not between 1 and 5
          or char_length(btrim(coalesce(x.title, ''))) > 120
          or char_length(btrim(coalesce(x.details, ''))) > 600
          or (btrim(coalesce(x.title, '')) = '' and btrim(coalesce(x.details, '')) <> '')) then
    raise exception 'plan_invalid' using errcode = 'AT422';
  end if;

  delete from onboarding_plan_days p where p.onboarding_id = p_onboarding_id;
  insert into onboarding_plan_days (onboarding_id, day, title, details, updated_by)
  select distinct on (x.day) p_onboarding_id, x.day, btrim(x.title),
         nullif(btrim(coalesce(x.details, '')), ''), v_me
  from jsonb_to_recordset(coalesce(p_days, '[]'::jsonb)) as x(day int, title text, details text)
  where btrim(coalesce(x.title, '')) <> ''
  order by x.day;

  perform onboarding_tick_link(
    p_onboarding_id, 'plan',
    exists (select 1 from onboarding_plan_days p where p.onboarding_id = p_onboarding_id), v_me);
end;
$$;
