-- Records for ⌘K: projects, teams, tickets, assets, policies and knowledge base entries. Each kind keeps the rule of
-- its own pages: projects and teams for everyone; tickets for the person who raised them and
-- the team that answers; assets for asset.read (a manager: their team's); retired policies for
-- those who manage policies; knowledge base entries that are published and meant for them.
create or replace function search_records(p_actor_id uuid, p_query text, p_per_kind integer)
returns table (
  kind text, id uuid, code text, title text, person text, status text, mine boolean,
  rank integer
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_q     text := lower(btrim(coalesce(p_query, '')));
  v_like  text;
  v_long  boolean;
  v_me    uuid := app_actor_employee(p_actor_id);
  v_per   integer := least(greatest(coalesce(p_per_kind, 4), 1), 10);
  v_hr_policies boolean := policies_can_manage(p_actor_id);
  v_all_assets  boolean := app_permission_scope(p_actor_id, 'asset.read') is not distinct from 'all';
begin
  perform app_require_actor(p_actor_id);
  if char_length(v_q) = 0 or char_length(v_q) > 100 then
    return;
  end if;
  v_like := search_like_escape(v_q);
  v_long := char_length(v_q) >= 3;

  return query
  with hits as (
    -- Projects: code, name or client.
    select 'project'::text as kind, p.id, p.code, p.name as title, lu.name as person,
           p.status::text as status,
           exists (select 1 from project_members m
                   where m.project_id = p.id and m.employee_id = v_me and m.left_on is null) as mine,
           case when lower(p.code) like v_like || '%' then 0
                when lower(p.name) like v_like || '%' then 1
                when ' ' || lower(p.name) like '% ' || v_like || '%' then 2
                else 3 end as rank
    from projects p
    left join employees le on le.id = p.lead_id
    left join users lu on lu.id = le.user_id
    where lower(p.code) like v_like || '%'
       or ' ' || lower(p.name) like '% ' || v_like || '%'
       or (v_long and lower(p.name) like '%' || v_like || '%')
       or ' ' || lower(coalesce(p.client, '')) like '% ' || v_like || '%'

    union all
    -- Teams: name.
    select 'team', t.id, null, t.name, lu.name, d.name,
           exists (select 1 from employees me where me.id = v_me and me.team_id = t.id),
           case when lower(t.name) like v_like || '%' then 1 else 2 end
    from teams t
    join departments d on d.id = t.department_id
    left join employees le on le.id = t.lead_id
    left join users lu on lu.id = le.user_id
    where ' ' || lower(t.name) like '% ' || v_like || '%'
       or (v_long and lower(t.name) like '%' || v_like || '%')

    union all
    -- Tickets: reference (IT-213) or subject; only those this person may open.
    select 'ticket', t.id, helpdesk_ref(t.team, t.number), t.subject, ru.name, t.status::text,
           t.requester_id = v_me,
           case when lower(helpdesk_ref(t.team, t.number)) like v_like || '%' then 0
                when ' ' || lower(t.subject) like '% ' || v_like || '%' then 2
                else 3 end
    from tickets t
    join employees re on re.id = t.requester_id
    join users ru on ru.id = re.user_id
    where (t.requester_id = v_me or helpdesk_is_agent(p_actor_id, t.team))
      and (lower(helpdesk_ref(t.team, t.number)) like v_like || '%'
           or ' ' || lower(t.subject) like '% ' || v_like || '%'
           or (v_long and lower(t.subject) like '%' || v_like || '%'))

    union all
    -- Assets: tag, serial, name, or (for those who see all) who has it.
    select 'asset', a.id, a.tag, a.name, hu.name, a.status::text,
           a.holder_id is not distinct from v_me and v_me is not null,
           case when lower(a.tag) like v_like || '%' or lower(coalesce(a.serial, '')) = v_q then 0
                when ' ' || lower(a.name) like '% ' || v_like || '%' then 2
                else 3 end
    from assets a
    left join employees he on he.id = a.holder_id
    left join users hu on hu.id = he.user_id
    where (v_all_assets or a.holder_id = v_me
           or (a.holder_id is not null and app_can_access_employee(p_actor_id, 'asset.read', a.holder_id)))
      and (lower(a.tag) like v_like || '%'
           or lower(coalesce(a.serial, '')) = v_q
           or ' ' || lower(a.name) like '% ' || v_like || '%'
           or (v_long and lower(a.name) like '%' || v_like || '%')
           or (v_long and a.kind::text like replace(v_like, ' ', '_') || '%')
           or (v_long and ' ' || lower(coalesce(hu.name, '')) like '% ' || v_like || '%'))

    union all
    -- Policies: title.
    select 'policy', p.id, null, p.title, null::text,
           case when p.retired_at is not null then 'retired'
                when p.needs_ack and not policies_confirmed(p.id, v_me) then 'due'
                else 'current' end,
           false,
           case when lower(p.title) like v_like || '%' then 1 else 2 end
    from policies p
    where (p.retired_at is null or v_hr_policies)
      and (' ' || lower(p.title) like '% ' || v_like || '%'
           or (v_long and lower(p.title) like '%' || v_like || '%'))

    union all
    -- Knowledge base: title words, or (from three letters) the text too. person = the space.
    select 'article', k.id, null, k.title,
           case k.space when 'it' then 'IT' when 'hr' then 'HR' when 'finance' then 'Finance'
                        else 'Facilities' end,
           k.kind::text, false,
           case when lower(k.title) like v_like || '%' then 1
                when ' ' || lower(k.title) like '% ' || v_like || '%' then 2
                else 3 end
    from kb_entries k
    where k.published_at is not null
      and (' ' || lower(k.title) like '% ' || v_like || '%'
           or (v_long and k.search @@ websearch_to_tsquery('english', v_q)))
      and kb_for(k.id, v_me)
  ),
  numbered as (
    select h.*, row_number() over (partition by h.kind order by h.rank, h.title) as n
    from hits h
  )
  select n.kind, n.id, n.code, n.title, n.person, n.status, n.mine, n.rank
  from numbered n
  where n.n <= v_per
  order by n.rank, array_position(array['ticket', 'asset', 'project', 'team', 'policy', 'article'], n.kind), n.title;
end;
$$;

-- What's waiting on this person, for ⌘K before anything is typed. Only the non-zero ones.
create or replace function search_suggestions(p_actor_id uuid)
returns table (key text, count integer)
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
  select s.key, s.count from (values
    ('leave_approvals', (select count(*)::int from leave_list_approvals(p_actor_id))),
    ('fix_approvals', (select count(*)::int from att_list_fix_approvals(p_actor_id))),
    ('timesheet_approvals', (select count(*)::int from ts_list_approvals(p_actor_id))),
    ('missing_clock_out', (select coalesce(max(t.missing_days), 0) from att_get_today(p_actor_id) t)),
    ('policies_due', (select policies_due_count(p_actor_id))),
    ('tickets_waiting', (select count(*)::int from tickets t
                         where t.requester_id = v_me and t.status = 'waiting')),
    ('onboarding_tasks', (select coalesce(max(v.open_tasks), 0)
                          from onboarding_viewer(p_actor_id, v_today) v))
  ) as s(key, count)
  where s.count > 0;
end;
$$;
