-- The checklist templates: the company's, for everyone, and each department's extras. Only
-- HR. A change reaches people added after it, never checklists already started.

-- The company first, then every department, with how many tasks each has.
create or replace function onboarding_template_list(p_actor_id uuid)
returns table (department_id uuid, name text, tasks integer)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_scope_all(p_actor_id, 'onboarding.manage');
  return query
  select null::uuid, null::text,
         (select count(*)::int from onboarding_template_tasks t where t.department_id is null)
  union all
  (select d.id, d.name,
          (select count(*)::int from onboarding_template_tasks t where t.department_id = d.id)
   from departments d
   order by d.name);
end;
$$;

-- One template's tasks (null: the company's), in due order.
create or replace function onboarding_template_tasks(p_actor_id uuid, p_department_id uuid)
returns table (
  id          uuid,
  title       text,
  hint        text,
  owner       onboarding_owner,
  due_days    integer,
  joiner_sees boolean,
  link        onboarding_link
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_scope_all(p_actor_id, 'onboarding.manage');
  return query
  select t.id, t.title, t.hint, t.owner, t.due_days, t.joiner_sees, t.link
  from onboarding_template_tasks t
  where t.department_id is not distinct from p_department_id
  order by t.due_days, array_position(enum_range(null::onboarding_owner), t.owner), t.title;
end;
$$;

-- Adds a task to a template (p_task_id null) or changes one. A task stays in its template.
-- Joiners always see their own tasks. Links: a buddy and the plan are the manager's, an asset
-- kind IT's,
-- details, documents, the kit and the policies the joiner's.
create or replace function onboarding_template_save(
  p_actor_id      uuid,
  p_task_id       uuid,
  p_department_id uuid,
  p_title         text,
  p_hint          text,
  p_owner         onboarding_owner,
  p_due_days      integer,
  p_joiner_sees   boolean,
  p_link          onboarding_link
)
returns table (task_id uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_text record;
  v_id   uuid;
begin
  perform app_require_scope_all(p_actor_id, 'onboarding.manage');
  select * into v_text from onboarding_check_text(p_title, p_hint);
  if p_owner is null then
    raise exception 'owner_not_allowed' using errcode = 'AT422';
  end if;
  if p_due_days is null or p_due_days not between -60 and 60 then
    raise exception 'due_out_of_range' using errcode = 'AT422';
  end if;
  if p_link is not null and not (
       (p_link in ('buddy', 'plan') and p_owner = 'manager')
       or (p_link in ('laptop', 'phone', 'accessory', 'access_card') and p_owner = 'it')
       or (p_link in ('personal', 'bank', 'documents', 'kit', 'policies') and p_owner = 'joiner')) then
    raise exception 'link_wrong_owner' using errcode = 'AT422';
  end if;

  if p_task_id is null then
    if p_department_id is not null
       and not exists (select 1 from departments d where d.id = p_department_id) then
      raise exception 'not_found' using errcode = 'AT422';
    end if;
    insert into onboarding_template_tasks (department_id, title, hint, owner, due_days,
                                           joiner_sees, link)
    values (p_department_id, v_text.title, v_text.hint, p_owner, p_due_days,
            p_owner = 'joiner' or coalesce(p_joiner_sees, false), p_link)
    returning id into v_id;
  else
    update onboarding_template_tasks t
    set title = v_text.title, hint = v_text.hint, owner = p_owner, due_days = p_due_days,
        joiner_sees = p_owner = 'joiner' or coalesce(p_joiner_sees, false), link = p_link
    where t.id = p_task_id
    returning t.id into v_id;
    if v_id is null then
      raise exception 'not_found' using errcode = 'AT422';
    end if;
  end if;
  return query select v_id;
end;
$$;

-- Takes a task out of its template. Checklists already started keep their copy.
create or replace function onboarding_template_remove(p_actor_id uuid, p_task_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform app_require_scope_all(p_actor_id, 'onboarding.manage');
  delete from onboarding_template_tasks t where t.id = p_task_id;
  if not found then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
end;
$$;
