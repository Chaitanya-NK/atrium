-- Onboarding emails. The daily job claims who to write to (the log makes each go out once) and
-- gives a claim back if its email fails. The buddy and "ready" emails follow changes in the app.

-- Weekday mornings: everyone with onboarding tasks due today or late, on checklists still
-- going. HR's tasks go to the HR person looking after the joiner, IT's to everyone in IT, and
-- the manager's and buddy's to them. Joiners get their own nudge instead.
create or replace function job_claim_onboarding_digest(p_today date)
returns table (recipient_id uuid, name text, email text, items jsonb)
language plpgsql
security definer
set search_path = public, pg_temp
set jit = off
as $$
#variable_conflict use_column
begin
  if extract(isodow from p_today) > 5 then
    return;
  end if;

  return query
  with open_tasks as (
    select t.title, t.owner, t.due_date, o.start_date, o.hr_id, o.buddy_id, e.manager_id,
           ju.name as joiner
    from onboarding_tasks t
    join onboardings o on o.id = t.onboarding_id
    join employees e on e.id = o.employee_id
    join users ju on ju.id = e.user_id
    where t.done_at is null and t.due_date <= p_today and t.owner <> 'joiner'
      and e.status <> 'exited' and e.archived_at is null and o.start_date + 30 >= p_today
  ),
  owned as (
    select x.recipient, t.*
    from open_tasks t
    cross join lateral (
      select t.hr_id where t.owner = 'hr'
      union all
      select ie.id from user_roles ur
      join roles r on r.id = ur.role_id and r.key = 'it'
      join employees ie on ie.user_id = ur.user_id
      where t.owner = 'it' and ie.status <> 'exited' and ie.archived_at is null
      union all
      select t.manager_id where t.owner = 'manager'
      union all
      select t.buddy_id where t.owner = 'buddy'
    ) as x(recipient)
    where x.recipient is not null
  ),
  due as (
    select w.recipient,
           jsonb_agg(jsonb_build_object('joiner', w.joiner, 'start_date', w.start_date,
                                        'title', w.title, 'due_date', w.due_date,
                                        'late', w.due_date < p_today)
                     order by w.start_date, w.joiner, w.due_date, w.title) as items
    from owned w
    join employees re on re.id = w.recipient
    join users ru on ru.id = re.user_id and ru.status = 'active'
    group by w.recipient
  ),
  claimed as (
    insert into onboarding_email_log (kind, recipient_id, sent_on)
    select 'digest', d.recipient, p_today from due d
    on conflict do nothing
    returning onboarding_email_log.recipient_id
  )
  select d.recipient, u.name, u.email, d.items
  from due d
  join claimed c on c.recipient_id = d.recipient
  join employees e on e.id = d.recipient
  join users u on u.id = e.user_id;
end;
$$;

-- Two days (and one day) before their start date: joiners who signed in and still have
-- to-dos open. Each checklist gets one nudge.
create or replace function job_claim_joiner_nudges(p_today date)
returns table (
  recipient_id  uuid,
  onboarding_id uuid,
  name          text,
  email         text,
  start_date    date,
  todos         text[]
)
language plpgsql
security definer
set search_path = public, pg_temp
set jit = off
as $$
#variable_conflict use_column
begin
  return query
  with due as (
    select o.id, o.employee_id, o.start_date,
           array(select t.title from onboarding_tasks t
                 where t.onboarding_id = o.id and t.owner = 'joiner' and t.done_at is null
                   and t.due_date < o.start_date
                 order by t.due_date, t.title) as todos
    from onboardings o
    join employees e on e.id = o.employee_id
    join users u on u.id = e.user_id
    where p_today between o.start_date - 2 and o.start_date - 1
      and u.status = 'active' and e.status <> 'exited' and e.archived_at is null
  ),
  claimed as (
    insert into onboarding_email_log (kind, recipient_id, onboarding_id, sent_on)
    select 'nudge', d.employee_id, d.id, p_today from due d
    where cardinality(d.todos) > 0
    on conflict do nothing
    returning onboarding_email_log.onboarding_id
  )
  select d.employee_id, d.id, u.name, u.email, d.start_date, d.todos
  from due d
  join claimed c on c.onboarding_id = d.id
  join employees e on e.id = d.employee_id
  join users u on u.id = e.user_id;
end;
$$;

-- An email that failed gives its claim back, so the next run tries again.
create or replace function job_release_onboarding_email(
  p_kind          text,
  p_recipient_id  uuid,
  p_onboarding_id uuid,
  p_sent_on       date
)
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  delete from onboarding_email_log l
  where l.kind = p_kind and l.recipient_id = p_recipient_id and l.sent_on = p_sent_on
    and l.onboarding_id is not distinct from p_onboarding_id;
$$;

-- After a joiner's change: once every to-do due before day 1 is done, their manager hears
-- about it, once (zero rows otherwise). Claims the email; the app sends it.
create or replace function onboarding_claim_ready_email(
  p_actor_id      uuid,
  p_onboarding_id uuid,
  p_today         date
)
returns table (manager_id uuid, name text, email text, joiner text, start_date date)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_o       onboardings;
  v_manager uuid;
begin
  perform app_require_actor(p_actor_id);
  select * into v_o from onboardings o where o.id = p_onboarding_id;
  if v_o.id is null or v_o.start_date <= p_today then
    return;
  end if;
  select e.manager_id into v_manager from employees e where e.id = v_o.employee_id;
  if v_manager is null
     or not exists (select 1 from onboarding_tasks t where t.onboarding_id = v_o.id
                    and t.owner = 'joiner' and t.due_date < v_o.start_date)
     or exists (select 1 from onboarding_tasks t where t.onboarding_id = v_o.id
                and t.owner = 'joiner' and t.due_date < v_o.start_date and t.done_at is null) then
    return;
  end if;

  insert into onboarding_email_log (kind, recipient_id, onboarding_id, sent_on)
  values ('ready', v_manager, v_o.id, p_today)
  on conflict do nothing;
  if not found then
    return;
  end if;

  return query
  select v_manager, mu.name, mu.email, ju.name, v_o.start_date
  from employees m
  join users mu on mu.id = m.user_id
  join employees j on j.id = v_o.employee_id
  join users ju on ju.id = j.user_id
  where m.id = v_manager and mu.status = 'active';
end;
$$;

-- For the email to a buddy who was just picked: who they're looking after and their tasks.
-- HR or the joiner's manager; zero rows without a buddy.
create or replace function onboarding_buddy_email(p_actor_id uuid, p_onboarding_id uuid)
returns table (
  name       text,
  email      text,
  joiner     text,
  title      text,
  location   text,
  manager    text,
  start_date date,
  tasks      jsonb
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  if not exists (select 1 from onboardings o join employees e on e.id = o.employee_id
                 where o.id = p_onboarding_id
                   and (onboarding_can_manage(p_actor_id)
                        or e.manager_id = app_actor_employee(p_actor_id))) then
    return;
  end if;
  return query
  select bu.name, bu.email, ju.name, j.title, l.name, mu.name, o.start_date,
         coalesce((select jsonb_agg(jsonb_build_object('title', t.title, 'due_date', t.due_date)
                                    order by t.due_date, t.title)
                   from onboarding_tasks t
                   where t.onboarding_id = o.id and t.owner = 'buddy' and t.done_at is null),
                  '[]'::jsonb)
  from onboardings o
  join employees b on b.id = o.buddy_id
  join users bu on bu.id = b.user_id and bu.status = 'active'
  join employees j on j.id = o.employee_id
  join users ju on ju.id = j.user_id
  join locations l on l.id = j.location_id
  left join employees m on m.id = j.manager_id
  left join users mu on mu.id = m.user_id
  where o.id = p_onboarding_id;
end;
$$;
