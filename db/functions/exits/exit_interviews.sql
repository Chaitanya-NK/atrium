-- Exit interviews and why people leave. The leaver answers during notice and can change their
-- answers until the last day; HR (exits.manage) reads them and adds notes. Insights
-- (exits.insights): HR sees quotes and names; the CEO sees totals only, and departments with
-- fewer than three leavers merged, so nobody can be picked out.

-- The leaver's own answers. No row: not on notice. answered: whether they've sent the form.
create or replace function exit_interview_mine(p_actor_id uuid)
returns table (
  answered boolean, main_reason exit_main_reason,
  rating_manager smallint, rating_growth smallint, rating_pay smallint,
  rating_balance smallint, rating_team smallint,
  work_again exit_answer, recommend exit_answer, change_text text, right_text text,
  submitted_at timestamptz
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
  select i.employee_id is not null, i.main_reason,
         i.rating_manager, i.rating_growth, i.rating_pay, i.rating_balance, i.rating_team,
         i.work_again, i.recommend, i.change_text, i.right_text, i.submitted_at
  from employees e
  left join exit_interviews i on i.employee_id = e.id
  where e.id = v_me and e.status = 'notice_period' and e.last_working_day is not null;
end;
$$;

-- The leaver sends (or changes) their answers. Only while on notice.
create or replace function exit_interview_save(
  p_actor_id       uuid,
  p_main_reason    exit_main_reason,
  p_rating_manager integer,
  p_rating_growth  integer,
  p_rating_pay     integer,
  p_rating_balance integer,
  p_rating_team    integer,
  p_work_again     exit_answer,
  p_recommend      exit_answer,
  p_change_text    text,
  p_right_text     text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_me     uuid := app_actor_employee(p_actor_id);
  v_change text := nullif(btrim(coalesce(p_change_text, '')), '');
  v_right  text := nullif(btrim(coalesce(p_right_text, '')), '');
begin
  perform app_require_actor(p_actor_id);
  if v_me is null or not exists (select 1 from employees e
                                 where e.id = v_me and e.status = 'notice_period') then
    raise exception 'not_leaving' using errcode = 'AT422';
  end if;
  if p_main_reason is null or p_work_again is null or p_recommend is null then
    raise exception 'answer_required' using errcode = 'AT422';
  end if;
  if not (coalesce(p_rating_manager, 0) between 1 and 5 and coalesce(p_rating_growth, 0) between 1 and 5
          and coalesce(p_rating_pay, 0) between 1 and 5 and coalesce(p_rating_balance, 0) between 1 and 5
          and coalesce(p_rating_team, 0) between 1 and 5) then
    raise exception 'rating_invalid' using errcode = 'AT422';
  end if;
  if char_length(v_change) > 1000 or char_length(v_right) > 1000 then
    raise exception 'text_too_long' using errcode = 'AT422';
  end if;
  insert into exit_interviews (employee_id, main_reason, rating_manager, rating_growth, rating_pay,
                               rating_balance, rating_team, work_again, recommend, change_text,
                               right_text)
  values (v_me, p_main_reason, p_rating_manager, p_rating_growth, p_rating_pay, p_rating_balance,
          p_rating_team, p_work_again, p_recommend, v_change, v_right)
  on conflict (employee_id) do update
  set main_reason = excluded.main_reason, rating_manager = excluded.rating_manager,
      rating_growth = excluded.rating_growth, rating_pay = excluded.rating_pay,
      rating_balance = excluded.rating_balance, rating_team = excluded.rating_team,
      work_again = excluded.work_again, recommend = excluded.recommend,
      change_text = excluded.change_text, right_text = excluded.right_text;
end;
$$;

-- For the sidebar badge: a leaver who hasn't sent the form yet.
create or replace function exit_interview_due(p_actor_id uuid)
returns table (due boolean)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (select 1 from employees e
                 where e.user_id = p_actor_id and e.status = 'notice_period'
                   and e.last_working_day is not null
                   and not exists (select 1 from exit_interviews i where i.employee_id = e.id));
$$;

-- HR: one leaver's answers and notes, next to the company's averages over the last 12 months.
create or replace function exit_interview_for(p_actor_id uuid, p_employee_id uuid, p_today date)
returns table (
  answered boolean, main_reason exit_main_reason,
  rating_manager smallint, rating_growth smallint, rating_pay smallint,
  rating_balance smallint, rating_team smallint,
  work_again exit_answer, recommend exit_answer, change_text text, right_text text,
  submitted_at timestamptz,
  notes text, regretted boolean, notes_by text, notes_at timestamptz,
  avg_manager numeric, avg_growth numeric, avg_pay numeric, avg_balance numeric, avg_team numeric
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_scope_all(p_actor_id, 'exits.manage');
  if not exits_is_leaving(p_employee_id) then
    return;
  end if;
  return query
  select i.employee_id is not null, i.main_reason,
         i.rating_manager, i.rating_growth, i.rating_pay, i.rating_balance, i.rating_team,
         i.work_again, i.recommend, i.change_text, i.right_text, i.submitted_at,
         n.notes, coalesce(n.regretted, false), nu.name, n.updated_at,
         a.m, a.g, a.p, a.b, a.t
  from (select p_employee_id as id) x
  left join exit_interviews i on i.employee_id = x.id
  left join exit_hr_notes n on n.employee_id = x.id
  left join employees ne on ne.id = n.updated_by
  left join users nu on nu.id = ne.user_id
  cross join (
    select round(avg(j.rating_manager), 1) m, round(avg(j.rating_growth), 1) g,
           round(avg(j.rating_pay), 1) p, round(avg(j.rating_balance), 1) b,
           round(avg(j.rating_team), 1) t
    from exit_interviews j join employees je on je.id = j.employee_id
    where je.last_working_day > p_today - 365
  ) a;
end;
$$;

-- HR: notes from the exit conversation, and whether we'd have wanted to keep them.
create or replace function exit_notes_save(
  p_actor_id    uuid,
  p_employee_id uuid,
  p_notes       text,
  p_regretted   boolean
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_notes text := nullif(btrim(coalesce(p_notes, '')), '');
begin
  perform app_require_scope_all(p_actor_id, 'exits.manage');
  if not exits_is_leaving(p_employee_id) then
    raise exception 'not_leaving' using errcode = 'AT422';
  end if;
  if char_length(v_notes) > 2000 then
    raise exception 'notes_too_long' using errcode = 'AT422';
  end if;
  insert into exit_hr_notes (employee_id, notes, regretted, updated_by)
  values (p_employee_id, v_notes, coalesce(p_regretted, false), app_actor_employee(p_actor_id))
  on conflict (employee_id) do update
  set notes = excluded.notes, regretted = excluded.regretted, updated_by = excluded.updated_by;
end;
$$;

-- Why people leave, over the 12 months before p_today. p_as_ceo: HR previews what the CEO sees;
-- anyone without exits.manage always gets that view.
create or replace function exit_insights(p_actor_id uuid, p_today date, p_as_ceo boolean)
returns table (data jsonb)
language plpgsql
stable
security definer
set search_path = public, pg_temp
set jit = off
as $$
#variable_conflict use_column
declare
  v_ceo  boolean;
  v_from date := p_today - 365;
begin
  perform app_require_scope_all(p_actor_id, 'exits.insights');
  v_ceo := p_as_ceo or not exits_can_manage(p_actor_id);
  return query
  with leavers as (
    select e.id, u.name, d.name as department, e.last_working_day as day,
           i.main_reason, i.work_again, i.change_text, i.right_text,
           i.rating_manager, i.rating_growth, i.rating_pay, i.rating_balance, i.rating_team,
           coalesce(n.regretted, false) as regretted, i.employee_id is not null as answered
    from employees e
    join users u on u.id = e.user_id
    join departments d on d.id = e.department_id
    left join exit_interviews i on i.employee_id = e.id
    left join exit_hr_notes n on n.employee_id = e.id
    where e.status = 'exited' and e.last_working_day > v_from and e.last_working_day <= p_today
  ),
  before as (
    select i.* from exit_interviews i join employees e on e.id = i.employee_id
    where e.status = 'exited' and e.last_working_day > v_from - 365
      and e.last_working_day <= v_from
  ),
  heads as (
    select d.name as department, count(*)::int as n
    from employees e join departments d on d.id = e.department_id
    where e.status in ('active', 'notice_period')
    group by d.name
  ),
  dept_raw as (
    select l.department, count(*)::int as left_n,
           (select l2.main_reason from leavers l2
            where l2.department = l.department and l2.main_reason is not null
            group by l2.main_reason order by count(*) desc, l2.main_reason limit 1) as top_reason
    from leavers l group by l.department
  ),
  depts as (
    select case when v_ceo and r.left_n < 3 then 'Other' else r.department end as department,
           sum(r.left_n)::int as left_n,
           sum(coalesce(h.n, 0))::int as heads,
           case when count(*) = 1 then max(r.top_reason::text) end as top_reason
    from dept_raw r left join heads h on h.department = r.department
    group by 1
  ),
  quarters as (
    select date_trunc('quarter', p_today - (q * 3 || ' months')::interval)::date as q_start
    from generate_series(3, 0, -1) q
  )
  select jsonb_build_object(
    'viewer', case when v_ceo then 'ceo' else 'hr' end,
    'from', v_from + 1,
    'to', p_today,
    'left', (select count(*) from leavers),
    'regretted', (select count(*) from leavers where regretted),
    'answered', (select count(*) from leavers where answered),
    'headcount', (select coalesce(sum(n), 0) from heads),
    'workAgain', jsonb_build_object(
      'yes', (select count(*) from leavers where work_again = 'yes'),
      'maybe', (select count(*) from leavers where work_again = 'maybe'),
      'no', (select count(*) from leavers where work_again = 'no')),
    'reasons', coalesce((
      select jsonb_agg(jsonb_build_object('reason', r.main_reason, 'count', r.n)
                       order by r.n desc, r.main_reason)
      from (select main_reason, count(*)::int n from leavers
            where main_reason is not null group by main_reason) r), '[]'::jsonb),
    'ratings', jsonb_build_array(
      jsonb_build_object('area', 'team',
        'now', (select round(avg(rating_team), 1) from leavers),
        'before', (select round(avg(rating_team), 1) from before)),
      jsonb_build_object('area', 'manager',
        'now', (select round(avg(rating_manager), 1) from leavers),
        'before', (select round(avg(rating_manager), 1) from before)),
      jsonb_build_object('area', 'balance',
        'now', (select round(avg(rating_balance), 1) from leavers),
        'before', (select round(avg(rating_balance), 1) from before)),
      jsonb_build_object('area', 'pay',
        'now', (select round(avg(rating_pay), 1) from leavers),
        'before', (select round(avg(rating_pay), 1) from before)),
      jsonb_build_object('area', 'growth',
        'now', (select round(avg(rating_growth), 1) from leavers),
        'before', (select round(avg(rating_growth), 1) from before))),
    'departments', coalesce((
      select jsonb_agg(jsonb_build_object('department', d.department, 'left', d.left_n,
                                          'headcount', d.heads, 'topReason', d.top_reason)
                       order by (d.department = 'Other'), d.left_n desc, d.department)
      from depts d), '[]'::jsonb),
    'quarters', (
      select jsonb_agg(jsonb_build_object(
               'start', q.q_start,
               'left', (select count(*) from leavers l
                        where l.day >= q.q_start and l.day < q.q_start + interval '3 months'),
               'regretted', (select count(*) from leavers l
                             where l.regretted and l.day >= q.q_start
                               and l.day < q.q_start + interval '3 months'))
             order by q.q_start)
      from quarters q),
    'quotes', case when v_ceo then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object('name', q.name, 'department', q.department,
                                          'day', q.day, 'reason', q.main_reason,
                                          'change', q.change_text, 'right', q.right_text)
                       order by q.day desc)
      from (select * from leavers
            where change_text is not null or right_text is not null
            order by day desc limit 12) q), '[]'::jsonb) end
  );
end;
$$;
