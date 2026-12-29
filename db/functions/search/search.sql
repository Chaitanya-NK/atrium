-- Global search (⌘K). Each kind of thing has its own function that applies the same access
-- rules as the page it opens.

-- LIKE treats % and _ as wildcards: someone searching for "50%" means the characters.
create or replace function search_like_escape(p_text text)
returns text
language sql
immutable
set search_path = public, pg_temp
as $$
  select replace(replace(replace(p_text, '\', '\\'), '%', '\%'), '_', '\_');
$$;

-- People by name (forgiving a typo: word similarity of at least 0.4), work email, employee code, title, team, department or a
-- skill. Leavers appear only for those who manage employees, and open on HR's page.
create or replace function search_people(p_actor_id uuid, p_query text, p_limit integer)
returns table (
  employee_id uuid, name text, title text, department text, location text, team text,
  matched_skill text, exited boolean, my_report boolean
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
  v_hr    boolean := app_permission_scope(p_actor_id, 'employee.manage') is not null;
  v_me    uuid;
  -- One or two letters match the start of a word only: "ne" finds Neha, not every engineer.
  v_long  boolean := char_length(btrim(coalesce(p_query, ''))) >= 3;
begin
  perform app_require_actor(p_actor_id);
  if char_length(v_q) = 0 or char_length(v_q) > 100 then
    return;
  end if;
  v_like := search_like_escape(v_q);
  select e.id into v_me from employees e where e.user_id = p_actor_id;

  return query
  with found as (
    select e.id, u.name, e.title, d.name as department, l.name as location, t.name as team,
           e.status = 'exited' as exited, e.manager_id = v_me as my_report,
           (select s.name from employee_skills es join skills s on s.id = es.skill_id
            where es.employee_id = e.id and lower(s.name) like v_like || '%'
            order by es.level desc, s.name limit 1) as skill,
           case
             when lower(u.name) like v_like || '%' then 0
             when ' ' || lower(u.name) like '% ' || v_like || '%' then 1
             when lower(e.emp_code) like v_like || '%' or split_part(u.email, '@', 1) like v_like || '%' then 2
             when v_long and lower(u.name) like '%' || v_like || '%' then 3
             when ' ' || lower(e.title) like '% ' || v_like || '%'
                  or ' ' || lower(t.name) like '% ' || v_like || '%'
                  or ' ' || lower(d.name) like '% ' || v_like || '%' then 4
             else 5
           end as rank,
           word_similarity(v_q, lower(u.name)) as sim, similarity(v_q, lower(u.name)) as full_sim
    from employees e
    join users u       on u.id = e.user_id
    join departments d on d.id = e.department_id
    join locations l   on l.id = e.location_id
    left join teams t  on t.id = e.team_id
    where e.archived_at is null
      and (e.status <> 'exited' or v_hr)
      and (
        ' ' || lower(u.name) like '% ' || v_like || '%'
        or (v_long and lower(u.name) like '%' || v_like || '%')
        or (v_long and word_similarity(v_q, lower(u.name)) >= 0.4)
        or split_part(u.email, '@', 1) like v_like || '%'
        or lower(e.emp_code) like v_like || '%'
        or ' ' || lower(e.title) like '% ' || v_like || '%'
        or ' ' || lower(t.name) like '% ' || v_like || '%'
        or ' ' || lower(d.name) like '% ' || v_like || '%'
        or exists (select 1 from employee_skills es join skills s on s.id = es.skill_id
                   where es.employee_id = e.id and lower(s.name) like v_like || '%')
      )
  )
  select f.id, f.name, f.title, f.department, f.location, f.team,
         case when f.rank = 5 then f.skill end, f.exited, coalesce(f.my_report, false)
  from found f
  -- A skill match only counts when nothing better explains the row.
  where f.rank < 5 or f.skill is not null or (v_long and f.sim >= 0.4)
  order by f.rank, f.exited, f.sim desc, f.full_sim desc, f.name
  limit least(greatest(coalesce(p_limit, 8), 1), 20);
end;
$$;

-- Something opened from search: kept as one of the person's last 8.
create or replace function search_recent_add(
  p_actor_id uuid, p_kind text, p_ref text, p_label text, p_detail text, p_href text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform app_require_actor(p_actor_id);
  insert into search_recent (user_id, kind, ref, label, detail, href)
  values (p_actor_id, p_kind, p_ref, p_label, p_detail, p_href)
  on conflict (user_id, kind, ref) do update
  set label = excluded.label, detail = excluded.detail, href = excluded.href,
      used_at = clock_timestamp();
  delete from search_recent r
  where r.user_id = p_actor_id
    and (r.kind, r.ref) not in (select r2.kind, r2.ref from search_recent r2
                                where r2.user_id = p_actor_id
                                order by r2.used_at desc limit 8);
end;
$$;

-- The last 8. A person who has since left (or can no longer be seen) drops out.
create or replace function search_recent_list(p_actor_id uuid)
returns table (kind text, ref text, label text, detail text, href text)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_hr boolean := app_permission_scope(p_actor_id, 'employee.manage') is not null;
begin
  perform app_require_actor(p_actor_id);
  return query
  select r.kind, r.ref, r.label, r.detail, r.href
  from search_recent r
  where r.user_id = p_actor_id
    and (r.kind <> 'person' or exists (
          select 1 from employees e
          where e.id::text = r.ref and e.archived_at is null and (e.status <> 'exited' or v_hr)))
  order by r.used_at desc
  limit 8;
end;
$$;

revoke execute on function search_like_escape(text) from public, app_exec;
