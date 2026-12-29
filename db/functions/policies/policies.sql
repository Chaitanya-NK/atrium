-- The company's policies. Everyone reads them; HR (policies.manage) publishes them and sees who
-- has confirmed. "Must confirm" means: every employee who hasn't left, joiners included.

create or replace function policies_can_manage(p_actor_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select app_permission_scope(p_actor_id, 'policies.manage') is not distinct from 'all';
$$;
revoke execute on function policies_can_manage(uuid) from public, app_exec;

-- The version people must have confirmed: the latest one that asked everyone again.
create or replace function policies_required_version(p_policy_id uuid)
returns integer
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select max(v.version) from policy_versions v where v.policy_id = p_policy_id and v.asks_again;
$$;
revoke execute on function policies_required_version(uuid) from public, app_exec;

-- Whether someone has confirmed what they must of a policy.
create or replace function policies_confirmed(p_policy_id uuid, p_employee_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (select 1 from policy_acks a
                 where a.policy_id = p_policy_id and a.employee_id = p_employee_id
                   and a.version >= policies_required_version(p_policy_id));
$$;
revoke execute on function policies_confirmed(uuid, uuid) from public, app_exec;

-- Who must confirm policies: everyone who hasn't left.
create or replace function policies_people()
returns setof employees
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select e.* from employees e where e.status <> 'exited' and e.archived_at is null;
$$;
revoke execute on function policies_people() from public, app_exec;

-- Ticks a joiner's "confirm the policies" to-do when nothing is left to confirm, and unticks
-- it when a new policy (or version) asks again.
create or replace function policies_sync_onboarding(p_employee_id uuid, p_by uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_onb uuid;
begin
  select o.id into v_onb from onboardings o where o.employee_id = p_employee_id;
  if v_onb is null then
    return;
  end if;
  perform onboarding_tick_link(
    v_onb, 'policies',
    not exists (select 1 from policies p
                where p.needs_ack and p.retired_at is null
                  and not policies_confirmed(p.id, p_employee_id)),
    p_by);
end;
$$;
revoke execute on function policies_sync_onboarding(uuid, uuid) from public, app_exec;

-- The library: current version of each policy and where the viewer stands. HR also sees
-- retired ones. state: due (to confirm), done (confirmed), reference (nothing to confirm).
create or replace function policies_list(p_actor_id uuid)
returns table (
  id           uuid,
  title        text,
  category     policy_category,
  needs_ack    boolean,
  version      integer,
  version_id   uuid,
  published_at timestamptz,
  confirm_by   date,
  state        text,
  acked_at     timestamptz,
  new_version  boolean,
  retired      boolean
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me uuid := app_actor_employee(p_actor_id);
  v_hr boolean := policies_can_manage(p_actor_id);
begin
  perform app_require_actor(p_actor_id);
  return query
  select p.id, p.title, p.category, p.needs_ack, cv.version, cv.id, cv.published_at,
         rv.confirm_by,
         case when not p.needs_ack or p.retired_at is not null then 'reference'
              when policies_confirmed(p.id, v_me) then 'done'
              else 'due' end,
         (select max(a.acked_at) from policy_acks a where a.policy_id = p.id and a.employee_id = v_me),
         -- Due because a newer version asked again, after confirming an older one.
         p.needs_ack and not policies_confirmed(p.id, v_me)
           and exists (select 1 from policy_acks a where a.policy_id = p.id and a.employee_id = v_me),
         p.retired_at is not null
  from policies p
  cross join lateral (select v.id, v.version, v.published_at from policy_versions v
                      where v.policy_id = p.id order by v.version desc limit 1) cv
  left join lateral (select v.confirm_by from policy_versions v
                     where v.policy_id = p.id and v.version = policies_required_version(p.id)) rv
    on true
  where p.retired_at is null or v_hr
  order by (p.needs_ack and p.retired_at is null and not policies_confirmed(p.id, v_me)) desc,
           p.retired_at nulls first, p.title;
end;
$$;

-- How many policies the viewer still has to confirm (the sidebar's count).
create or replace function policies_due_count(p_actor_id uuid)
returns table (due integer)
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
  select count(*)::int from policies p
  where v_me is not null and p.needs_ack and p.retired_at is null
    and not policies_confirmed(p.id, v_me);
end;
$$;

-- One policy with every version, newest first, and when the viewer confirmed each.
create or replace function policies_versions(p_actor_id uuid, p_policy_id uuid)
returns table (
  id           uuid,
  version      integer,
  file_name    text,
  changes      text,
  asks_again   boolean,
  confirm_by   date,
  published_at timestamptz,
  published_by text,
  acked_at     timestamptz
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
  if not exists (select 1 from policies p where p.id = p_policy_id
                 and (p.retired_at is null or policies_can_manage(p_actor_id))) then
    return;
  end if;
  return query
  select v.id, v.version, v.file_name, v.changes, v.asks_again, v.confirm_by, v.published_at,
         u.name,
         (select a.acked_at from policy_acks a
          where a.policy_id = v.policy_id and a.employee_id = v_me and a.version = v.version)
  from policy_versions v
  left join employees e on e.id = v.published_by
  left join users u on u.id = e.user_id
  where v.policy_id = p_policy_id
  order by v.version desc;
end;
$$;

-- Where a version's PDF is, for a short-lived link. Anyone may read a policy that isn't
-- retired; HR any.
create or replace function policies_file(p_actor_id uuid, p_version_id uuid)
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
  select u.storage_key, v.file_name, u.content_type
  from policy_versions v
  join policies p on p.id = v.policy_id
  join uploads u on u.id = v.upload_id
  where v.id = p_version_id and (p.retired_at is null or policies_can_manage(p_actor_id));
end;
$$;

-- The viewer confirms the current version of a policy.
create or replace function policies_ack(p_actor_id uuid, p_policy_id uuid, p_version integer)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_me uuid := app_actor_employee(p_actor_id);
  v_p  policies;
begin
  perform app_require_actor(p_actor_id);
  select * into v_p from policies p where p.id = p_policy_id;
  if v_p.id is null or v_p.retired_at is not null or v_me is null then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  if not v_p.needs_ack then
    raise exception 'nothing_to_confirm' using errcode = 'AT422';
  end if;
  if p_version is distinct from (select max(v.version) from policy_versions v
                                 where v.policy_id = p_policy_id) then
    raise exception 'version_changed' using errcode = 'AT422';
  end if;
  insert into policy_acks (policy_id, employee_id, version) values (p_policy_id, v_me, p_version)
  on conflict do nothing;
  perform policies_sync_onboarding(v_me, v_me);
end;
$$;

-- HR: every policy with how many of the people who must have confirmed it.
create or replace function policies_admin_list(p_actor_id uuid)
returns table (
  id           uuid,
  title        text,
  category     policy_category,
  needs_ack    boolean,
  version      integer,
  published_at timestamptz,
  confirm_by   date,
  confirmed    integer,
  total        integer,
  retired      boolean
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
set jit = off
as $$
#variable_conflict use_column
declare
  v_total int;
begin
  perform app_require_scope_all(p_actor_id, 'policies.manage');
  select count(*) into v_total from policies_people();
  return query
  select p.id, p.title, p.category, p.needs_ack, cv.version, cv.published_at,
         (select v.confirm_by from policy_versions v
          where v.policy_id = p.id and v.version = policies_required_version(p.id)),
         case when p.needs_ack then
           (select count(*)::int from policies_people() e
            join policy_acks a on a.employee_id = e.id and a.policy_id = p.id
                              and a.version >= policies_required_version(p.id))
         else 0 end,
         case when p.needs_ack then v_total else 0 end,
         p.retired_at is not null
  from policies p
  cross join lateral (select v.version, v.published_at from policy_versions v
                      where v.policy_id = p.id order by v.version desc limit 1) cv
  order by p.retired_at nulls first, p.title;
end;
$$;

-- HR: who still has to confirm a policy.
create or replace function policies_pending_people(p_actor_id uuid, p_policy_id uuid)
returns table (person jsonb, department text, status text, joining boolean)
language plpgsql
stable
security definer
set search_path = public, pg_temp
set jit = off
as $$
#variable_conflict use_column
begin
  perform app_require_scope_all(p_actor_id, 'policies.manage');
  return query
  select app_person_card(e.id), d.name, e.status::text,
         exists (select 1 from onboardings o where o.employee_id = e.id
                 and o.start_date > (now() at time zone 'Asia/Kolkata')::date)
  from policies_people() e
  join departments d on d.id = e.department_id
  join policies p on p.id = p_policy_id and p.needs_ack and p.retired_at is null
  where not policies_confirmed(p_policy_id, e.id)
  order by d.name, app_person_card(e.id) ->> 'name';
end;
$$;

-- Files an upload as a policy's next version. Internal.
create or replace function policies_add_version(
  p_policy_id  uuid,
  p_by         uuid,
  p_upload_id  uuid,
  p_file_name  text,
  p_size       integer,
  p_changes    text,
  p_asks_again boolean,
  p_confirm_by date
)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_next    int := coalesce((select max(v.version) from policy_versions v
                             where v.policy_id = p_policy_id), 0) + 1;
  v_changes text := nullif(btrim(coalesce(p_changes, '')), '');
begin
  if char_length(coalesce(v_changes, '')) > 600 then
    raise exception 'changes_too_long' using errcode = 'AT422';
  end if;
  update uploads u set status = 'attached'
  where u.id = p_upload_id and u.owner_id = p_by and u.status = 'pending'
    and u.content_type = 'application/pdf';
  if not found then
    raise exception 'invalid_upload' using errcode = 'AT422';
  end if;
  insert into policy_versions (policy_id, version, upload_id, file_name, size_bytes, changes,
                               asks_again, confirm_by, published_by)
  values (p_policy_id, v_next, p_upload_id, documents_clean_name(p_file_name),
          greatest(coalesce(p_size, 1), 1), v_changes, v_next = 1 or coalesce(p_asks_again, false),
          p_confirm_by, p_by);
  return v_next;
end;
$$;
revoke execute on function policies_add_version(uuid, uuid, uuid, text, integer, text, boolean, date)
  from public, app_exec;

-- After a publish: joiners' "confirm the policies" to-dos follow.
create or replace function policies_sync_joiners(p_by uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_emp uuid;
begin
  for v_emp in select o.employee_id from onboardings o
               join employees e on e.id = o.employee_id
               where e.status <> 'exited' and o.start_date + 30 >= (now() at time zone 'Asia/Kolkata')::date loop
    perform policies_sync_onboarding(v_emp, p_by);
  end loop;
end;
$$;
revoke execute on function policies_sync_joiners(uuid) from public, app_exec;

-- HR publishes a new policy as its version 1.
create or replace function policies_create(
  p_actor_id   uuid,
  p_title      text,
  p_category   policy_category,
  p_needs_ack  boolean,
  p_upload_id  uuid,
  p_file_name  text,
  p_size       integer,
  p_confirm_by date,
  p_today      date
)
returns table (policy_id uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me    uuid := app_actor_employee(p_actor_id);
  v_title text := btrim(coalesce(p_title, ''));
  v_id    uuid;
begin
  perform app_require_scope_all(p_actor_id, 'policies.manage');
  if char_length(v_title) not between 1 and 120 then
    raise exception 'title_invalid' using errcode = 'AT422';
  end if;
  if exists (select 1 from policies p where lower(p.title) = lower(v_title)) then
    raise exception 'title_taken' using errcode = 'AT422';
  end if;
  if p_category is null then
    raise exception 'category_required' using errcode = 'AT422';
  end if;
  if p_confirm_by is not null and (not coalesce(p_needs_ack, false) or p_confirm_by < p_today) then
    raise exception 'confirm_by_invalid' using errcode = 'AT422';
  end if;
  if v_me is null then
    raise exception 'invalid_upload' using errcode = 'AT422';
  end if;
  insert into policies (title, category, needs_ack, created_by)
  values (v_title, p_category, coalesce(p_needs_ack, false), v_me)
  returning id into v_id;
  perform policies_add_version(v_id, v_me, p_upload_id, p_file_name, p_size, null, true, p_confirm_by);
  perform policies_sync_joiners(v_me);
  return query select v_id;
end;
$$;

-- HR publishes the next version. asks_again: everyone confirms again; otherwise earlier
-- confirmations still count.
create or replace function policies_publish_version(
  p_actor_id   uuid,
  p_policy_id  uuid,
  p_upload_id  uuid,
  p_file_name  text,
  p_size       integer,
  p_changes    text,
  p_asks_again boolean,
  p_confirm_by date,
  p_today      date
)
returns table (version integer)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me uuid := app_actor_employee(p_actor_id);
  v_p  policies;
  v_n  int;
begin
  perform app_require_scope_all(p_actor_id, 'policies.manage');
  select * into v_p from policies p where p.id = p_policy_id for update;
  if v_p.id is null or v_p.retired_at is not null then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  if p_confirm_by is not null
     and (not v_p.needs_ack or not coalesce(p_asks_again, false) or p_confirm_by < p_today) then
    raise exception 'confirm_by_invalid' using errcode = 'AT422';
  end if;
  v_n := policies_add_version(v_p.id, v_me, p_upload_id, p_file_name, p_size, p_changes,
                              p_asks_again, p_confirm_by);
  if v_p.needs_ack and p_asks_again then
    perform policies_sync_joiners(v_me);
  end if;
  return query select v_n;
end;
$$;

-- HR renames a policy, moves it, or changes whether people must confirm it.
create or replace function policies_update(
  p_actor_id  uuid,
  p_policy_id uuid,
  p_title     text,
  p_category  policy_category,
  p_needs_ack boolean
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_title text := btrim(coalesce(p_title, ''));
begin
  perform app_require_scope_all(p_actor_id, 'policies.manage');
  if char_length(v_title) not between 1 and 120 then
    raise exception 'title_invalid' using errcode = 'AT422';
  end if;
  if exists (select 1 from policies p where lower(p.title) = lower(v_title) and p.id <> p_policy_id) then
    raise exception 'title_taken' using errcode = 'AT422';
  end if;
  update policies p set title = v_title, category = coalesce(p_category, p.category),
                        needs_ack = coalesce(p_needs_ack, p.needs_ack)
  where p.id = p_policy_id;
  if not found then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  perform policies_sync_joiners(app_actor_employee(p_actor_id));
end;
$$;

-- HR retires a policy (it leaves the library; confirmations are kept) or brings it back.
create or replace function policies_set_retired(p_actor_id uuid, p_policy_id uuid, p_retired boolean)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform app_require_scope_all(p_actor_id, 'policies.manage');
  update policies p set retired_at = case when p_retired then coalesce(p.retired_at, now()) end
  where p.id = p_policy_id;
  if not found then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  perform policies_sync_joiners(app_actor_employee(p_actor_id));
end;
$$;

-- HR reminds everyone who hasn't confirmed: once a day a policy. Returns who to write to.
create or replace function policies_claim_reminder(p_actor_id uuid, p_policy_id uuid, p_today date)
returns table (name text, email text, title text, version integer, confirm_by date)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_p policies;
begin
  perform app_require_scope_all(p_actor_id, 'policies.manage');
  select * into v_p from policies p where p.id = p_policy_id;
  if v_p.id is null or v_p.retired_at is not null or not v_p.needs_ack then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  if not exists (select 1 from policies_people() e where not policies_confirmed(v_p.id, e.id)) then
    raise exception 'nothing_pending' using errcode = 'AT422';
  end if;
  insert into policy_reminders (policy_id, sent_on, sent_by)
  values (v_p.id, p_today, app_actor_employee(p_actor_id))
  on conflict do nothing;
  if not found then
    raise exception 'already_reminded' using errcode = 'AT422';
  end if;
  return query
  select u.name, u.email, v_p.title, policies_required_version(v_p.id),
         (select v.confirm_by from policy_versions v
          where v.policy_id = v_p.id and v.version = policies_required_version(v_p.id))
  from policies_people() e
  join users u on u.id = e.user_id and u.status = 'active'
  where not policies_confirmed(v_p.id, e.id);
end;
$$;

-- Whether the viewer is HR here.
create or replace function policies_viewer(p_actor_id uuid)
returns table (can_manage boolean)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  return query select policies_can_manage(p_actor_id);
end;
$$;
