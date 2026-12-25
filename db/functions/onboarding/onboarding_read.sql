-- Reading onboarding: what the viewer can do, HR's board, one person's checklist, and the
-- tasks that are the viewer's own.

-- can_manage: HR's board and templates. open_tasks: the viewer's own tasks not done yet, for
-- checklists that aren't done. welcome: the viewer is a joiner with a checklist still going,
-- and their own to-dos not done yet.
create or replace function onboarding_viewer(p_actor_id uuid, p_today date)
returns table (
  can_manage     boolean,
  is_it          boolean,
  open_tasks     integer,
  has_welcome    boolean,
  welcome_todos  integer
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_me    uuid := app_actor_employee(p_actor_id);
  v_is_it boolean := onboarding_is_it(p_actor_id);
  v_own   onboardings;
begin
  perform app_require_actor(p_actor_id);
  select * into v_own from onboardings o
  where o.employee_id = v_me and o.start_date + 30 >= p_today;

  return query
  select onboarding_can_manage(p_actor_id), v_is_it,
         (select count(*)::int
          from onboarding_tasks t
          join onboardings o on o.id = t.onboarding_id
          join employees e on e.id = o.employee_id
          where t.done_at is null and t.owner in ('it', 'manager', 'buddy')
            and e.status <> 'exited' and o.start_date + 30 >= p_today
            and onboarding_owns(v_me, v_is_it, t.owner, e.id, e.manager_id, o.buddy_id)),
         v_own.id is not null,
         (select count(*)::int from onboarding_tasks t
          where t.onboarding_id = v_own.id and t.owner = 'joiner' and t.done_at is null);
end;
$$;

-- True while the viewer is a joiner whose start date is still ahead: they see only the
-- welcome page.
create or replace function onboarding_welcome_only(p_actor_id uuid, p_today date)
returns table (welcome_only boolean)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  return query
  select exists (select 1 from onboardings o
                 where o.employee_id = app_actor_employee(p_actor_id) and o.start_date > p_today);
end;
$$;

-- Everyone joining and recently joined, for HR. Checklists that finished more than 180 days
-- ago drop off.
create or replace function onboarding_board(p_actor_id uuid, p_today date)
returns table (
  id           uuid,
  employee_id  uuid,
  person       jsonb,
  department   text,
  location     text,
  manager      text,
  buddy        jsonb,
  hr           text,
  start_date   date,
  stage        text,
  total        integer,
  done         integer,
  late         integer,
  late_titles  text[],
  before_total integer,
  before_done  integer,
  owners       jsonb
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
  if not onboarding_can_manage(p_actor_id) then
    raise exception 'Not allowed: onboarding.manage' using errcode = 'AT403';
  end if;

  return query
  with counts as (
    select t.onboarding_id,
           count(*)::int as total,
           count(t.done_at)::int as done,
           count(*) filter (where t.done_at is null and t.due_date < p_today)::int as late,
           coalesce((array_agg(t.title order by t.due_date, t.title)
                     filter (where t.done_at is null and t.due_date < p_today))[1:3], '{}') as late_titles,
           count(*) filter (where t.due_date < o.start_date)::int as before_total,
           count(t.done_at) filter (where t.due_date < o.start_date)::int as before_done
    from onboarding_tasks t
    join onboardings o on o.id = t.onboarding_id
    group by t.onboarding_id
  ),
  by_owner as (
    select x.onboarding_id,
           jsonb_agg(jsonb_build_object('owner', x.owner, 'total', x.total, 'done', x.done)
                     order by x.owner) as owners
    from (select t.onboarding_id, t.owner, count(*)::int as total, count(t.done_at)::int as done
          from onboarding_tasks t group by t.onboarding_id, t.owner) x
    group by x.onboarding_id
  )
  select o.id, e.id, app_person_card(e.id), d.name, l.name, mu.name,
         case when o.buddy_id is not null then app_person_card(o.buddy_id) end, hu.name,
         o.start_date,
         onboarding_stage(o.start_date, coalesce(c.total - c.done, 0), p_today),
         coalesce(c.total, 0), coalesce(c.done, 0), coalesce(c.late, 0),
         coalesce(c.late_titles, '{}'), coalesce(c.before_total, 0), coalesce(c.before_done, 0),
         coalesce(b.owners, '[]'::jsonb)
  from onboardings o
  join employees e on e.id = o.employee_id
  join departments d on d.id = e.department_id
  join locations l on l.id = e.location_id
  left join employees m on m.id = e.manager_id
  left join users mu on mu.id = m.user_id
  left join employees h on h.id = o.hr_id
  left join users hu on hu.id = h.user_id
  left join counts c on c.onboarding_id = o.id
  left join by_owner b on b.onboarding_id = o.id
  where e.status <> 'exited' and o.start_date >= p_today - 210
  order by o.start_date, app_person_card(e.id) ->> 'name';
end;
$$;

-- One person's checklist header, for HR (zero rows: no such checklist, or not HR).
create or replace function onboarding_get(p_actor_id uuid, p_onboarding_id uuid, p_today date)
returns table (
  id          uuid,
  employee_id uuid,
  person      jsonb,
  email       text,
  department  text,
  location    text,
  manager     jsonb,
  buddy       jsonb,
  hr          jsonb,
  start_date  date,
  stage       text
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
  if not onboarding_can_manage(p_actor_id) then
    return;
  end if;

  return query
  select o.id, e.id, app_person_card(e.id), u.email, d.name, l.name,
         case when e.manager_id is not null then app_person_card(e.manager_id) end,
         case when o.buddy_id is not null then app_person_card(o.buddy_id) end,
         case when o.hr_id is not null then app_person_card(o.hr_id) end,
         o.start_date,
         onboarding_stage(o.start_date,
                          (select count(*) from onboarding_tasks t
                           where t.onboarding_id = o.id and t.done_at is null), p_today)
  from onboardings o
  join employees e on e.id = o.employee_id
  join users u on u.id = e.user_id
  join departments d on d.id = e.department_id
  join locations l on l.id = e.location_id
  where o.id = p_onboarding_id;
end;
$$;

-- Every task on one checklist, for HR: in due order, with who ticked each one.
create or replace function onboarding_task_list(p_actor_id uuid, p_onboarding_id uuid)
returns table (
  id          uuid,
  title       text,
  hint        text,
  owner       onboarding_owner,
  due_date    date,
  due_days    integer,
  joiner_sees boolean,
  link        onboarding_link,
  done_at     timestamptz,
  done_by     text,
  one_off     boolean,
  added_by    text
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
  if not onboarding_can_manage(p_actor_id) then
    raise exception 'Not allowed: onboarding.manage' using errcode = 'AT403';
  end if;

  return query
  select t.id, t.title, t.hint, t.owner, t.due_date, t.due_date - o.start_date, t.joiner_sees,
         t.link, t.done_at, du.name, t.one_off, au.name
  from onboarding_tasks t
  join onboardings o on o.id = t.onboarding_id
  left join employees de on de.id = t.done_by
  left join users du on du.id = de.user_id
  left join employees ae on ae.id = t.added_by
  left join users au on au.id = ae.user_id
  where t.onboarding_id = p_onboarding_id
  order by t.due_date, array_position(enum_range(null::onboarding_owner), t.owner), t.created_at,
           t.title;
end;
$$;

-- The viewer's own tasks (IT's, a manager's, a buddy's) on checklists that aren't done, with
-- who they're for. Done tasks stay on the list, ticked.
create or replace function onboarding_my_tasks(p_actor_id uuid, p_today date)
returns table (
  id            uuid,
  onboarding_id uuid,
  person        jsonb,
  department    text,
  location      text,
  start_date    date,
  joiner_total  integer,
  joiner_done   integer,
  title         text,
  hint          text,
  owner         onboarding_owner,
  due_date      date,
  due_days      integer,
  link          onboarding_link,
  done_at       timestamptz,
  done_by       text,
  one_off       boolean,
  can_remove    boolean,
  kit_item      text,
  kit           jsonb
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
set jit = off
as $$
#variable_conflict use_column
declare
  v_me    uuid := app_actor_employee(p_actor_id);
  v_is_it boolean := onboarding_is_it(p_actor_id);
begin
  perform app_require_actor(p_actor_id);

  return query
  with mine as (
    select o.*
    from onboardings o
    join employees e on e.id = o.employee_id
    where e.status <> 'exited'
      and onboarding_stage(o.start_date,
                           (select count(*) from onboarding_tasks t
                            where t.onboarding_id = o.id and t.done_at is null), p_today) <> 'done'
  )
  select t.id, o.id, app_person_card(e.id), d.name, l.name, o.start_date,
         (select count(*)::int from onboarding_tasks j
          where j.onboarding_id = o.id and j.owner = 'joiner'),
         (select count(j.done_at)::int from onboarding_tasks j
          where j.onboarding_id = o.id and j.owner = 'joiner'),
         t.title, t.hint, t.owner, t.due_date, t.due_date - o.start_date, t.link, t.done_at,
         du.name, t.one_off, t.one_off and t.added_by = v_me, t.kit_item,
         case when k.onboarding_id is not null then jsonb_build_object(
           'laptop', kl.name, 'match', kl.match, 'tshirt', k.tshirt, 'keyboard', k.keyboard,
           'extras', to_jsonb(k.extras)) end
  from mine o
  join employees e on e.id = o.employee_id
  join departments d on d.id = e.department_id
  join locations l on l.id = e.location_id
  join onboarding_tasks t on t.onboarding_id = o.id
  left join employees de on de.id = t.done_by
  left join users du on du.id = de.user_id
  left join onboarding_kits k on k.onboarding_id = o.id
  left join onboarding_kit_laptops kl on kl.key = k.laptop
  where t.owner in ('it', 'manager', 'buddy')
    and onboarding_owns(v_me, v_is_it, t.owner, e.id, e.manager_id, o.buddy_id)
  order by o.start_date, e.id, t.due_date, t.created_at, t.title;
end;
$$;
