-- Pulse surveys. HR, the CEO and admins (survey.manage) create them; everyone they're for
-- answers each round once, anonymously. Days are the company's (att_local_today).
--
-- Anonymity: survey_participants says who has answered a round; survey_responses and
-- survey_answers say what was said. Nothing here returns one alongside the other.

create or replace function sv_can_manage(p_actor_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select app_permission_scope(p_actor_id, 'survey.manage') is not null;
$$;
revoke execute on function sv_can_manage(uuid) from public, app_exec;

-- Is this employee in the survey's audience?
create or replace function sv_for(p_survey_id uuid, p_employee_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select s.audience_all or exists (
    select 1 from survey_audience x join employees e on e.id = p_employee_id
    where x.survey_id = s.id
      and ((x.kind = 'department' and x.ref_id = e.department_id)
        or (x.kind = 'location' and x.ref_id = e.location_id)
        or (x.kind = 'team' and x.ref_id = e.team_id)))
  from surveys s where s.id = p_survey_id;
$$;
revoke execute on function sv_for(uuid, uuid) from public, app_exec;

-- Everyone it asks who can be told: working here and able to sign in.
create or replace function sv_people(p_survey_id uuid)
returns table (employee_id uuid, user_id uuid)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select e.id, e.user_id from employees e join users u on u.id = e.user_id
  where e.status in ('active', 'notice_period') and e.archived_at is null and u.status = 'active'
    and sv_for(p_survey_id, e.id);
$$;
revoke execute on function sv_people(uuid) from public, app_exec;

create or replace function sv_audience_json(p_survey_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(jsonb_agg(jsonb_build_object('kind', x.kind, 'id', x.ref_id,
           'name', coalesce(d.name, l.name, t.name)) order by x.kind, coalesce(d.name, l.name, t.name)),
           '[]'::jsonb)
  from survey_audience x
  left join departments d on x.kind = 'department' and d.id = x.ref_id
  left join locations l   on x.kind = 'location' and l.id = x.ref_id
  left join teams t       on x.kind = 'team' and t.id = x.ref_id
  where x.survey_id = p_survey_id;
$$;
revoke execute on function sv_audience_json(uuid) from public, app_exec;

-- Has any round been open? Then the questions and who's asked can't change.
create or replace function sv_started(p_survey_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (select 1 from survey_rounds r
                 where r.survey_id = p_survey_id
                   and (r.opened_at is not null or r.opens_on <= att_local_today()));
$$;
revoke execute on function sv_started(uuid) from public, app_exec;

-- Clears the "Needs you" items for a round: for one person (who answered), or for everyone.
create or replace function sv_done(p_round_id uuid, p_user_id uuid)
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  update notifications n
  set done_at = clock_timestamp(), read_at = coalesce(n.read_at, clock_timestamp())
  where n.ref in ('survey:' || p_round_id, 'survey:' || p_round_id || ':reminder')
    and n.needs_action and n.done_at is null
    and (p_user_id is null or n.user_id = p_user_id);
$$;
revoke execute on function sv_done(uuid, uuid) from public, app_exec;

-- ---------------------------------------------------------------------------------------------
-- Answering
-- ---------------------------------------------------------------------------------------------

-- The person's surveys: rounds open now that are for them, and rounds they answered lately.
create or replace function sv_mine(p_actor_id uuid)
returns table (
  round_id uuid, survey_id uuid, title text, about text, author text, number integer,
  repeat_weeks integer, opens_on date, closes_on date, questions integer, answered boolean,
  open boolean
)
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
  select r.id, s.id, s.title, s.about, au.name, r.number, s.repeat_weeks, r.opens_on,
         r.closes_on,
         (select count(*)::int from survey_questions q where q.survey_id = s.id),
         exists (select 1 from survey_participants p where p.round_id = r.id and p.employee_id = v_me),
         v_today between r.opens_on and r.closes_on
  from survey_rounds r
  join surveys s on s.id = r.survey_id
  join employees a on a.id = s.created_by
  join users au on au.id = a.user_id
  where not s.draft and r.opens_on <= v_today
    and (
      (v_today <= r.closes_on and sv_for(s.id, v_me))
      or (exists (select 1 from survey_participants p where p.round_id = r.id and p.employee_id = v_me)
          and r.closes_on >= v_today - 90)
    )
  order by (v_today <= r.closes_on
            and not exists (select 1 from survey_participants p
                            where p.round_id = r.id and p.employee_id = v_me)) desc,
           case when v_today <= r.closes_on then r.closes_on end,
           r.closes_on desc;
end;
$$;

-- How many open rounds are waiting on the person: the sidebar's count.
create or replace function sv_waiting_count(p_actor_id uuid)
returns table (waiting integer)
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
  select count(*)::int
  from survey_rounds r join surveys s on s.id = r.survey_id
  where not s.draft and v_today between r.opens_on and r.closes_on and sv_for(s.id, v_me)
    and not exists (select 1 from survey_participants p where p.round_id = r.id and p.employee_id = v_me);
end;
$$;

-- A round's questions, for someone it asks (or a survey manager).
create or replace function sv_questions(p_actor_id uuid, p_round_id uuid)
returns table (
  id uuid, pos integer, kind survey_question_kind, text text, low_label text,
  high_label text, options text[]
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me     uuid := app_actor_employee(p_actor_id);
  v_survey surveys;
begin
  perform app_require_actor(p_actor_id);
  select s.* into v_survey from survey_rounds r join surveys s on s.id = r.survey_id
  where r.id = p_round_id;
  if v_survey.id is null
     or not (sv_can_manage(p_actor_id) or (not v_survey.draft and sv_for(v_survey.id, v_me))) then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  return query
  select q.id, q.position, q.kind, q.text, q.low_label, q.high_label, q.options
  from survey_questions q where q.survey_id = v_survey.id
  order by q.position;
end;
$$;

-- Sends a round's answers. p_answers: [{question_id, value?, choices?, comment?}]. Once only:
-- the answers aren't linked to the person, so they can't be changed.
create or replace function sv_answer(p_actor_id uuid, p_round_id uuid, p_answers jsonb)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me       uuid := app_actor_employee(p_actor_id);
  v_round    survey_rounds;
  v_survey   surveys;
  v_q        survey_questions;
  v_a        jsonb;
  v_value    integer;
  v_choices  integer[];
  v_comment  text;
  v_response uuid;
  v_n        integer;
begin
  perform app_require_actor(p_actor_id);
  select * into v_round from survey_rounds r where r.id = p_round_id;
  select * into v_survey from surveys s where s.id = v_round.survey_id;
  if v_round.id is null or v_survey.draft or not sv_for(v_survey.id, v_me) then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  if att_local_today() not between v_round.opens_on and v_round.closes_on then
    raise exception 'closed' using errcode = 'AT422';
  end if;
  if jsonb_typeof(coalesce(p_answers, 'null'::jsonb)) <> 'array' then
    raise exception 'invalid_answer' using errcode = 'AT422';
  end if;
  if exists (
       select 1 from jsonb_array_elements(p_answers) x
       where not exists (select 1 from survey_questions q
                         where q.survey_id = v_survey.id and q.id::text = x ->> 'question_id'))
     or (select count(*) from jsonb_array_elements(p_answers))
        <> (select count(distinct x ->> 'question_id') from jsonb_array_elements(p_answers) x) then
    raise exception 'invalid_answer' using errcode = 'AT422';
  end if;

  -- First: who has answered. The primary key makes a second send fail here.
  insert into survey_participants (round_id, employee_id) values (p_round_id, v_me)
  on conflict do nothing;
  if not found then
    raise exception 'already_answered' using errcode = 'AT422';
  end if;
  insert into survey_responses (round_id) values (p_round_id) returning survey_responses.id into v_response;

  for v_q in select * from survey_questions q where q.survey_id = v_survey.id order by q.position loop
    select x into v_a from jsonb_array_elements(p_answers) x where x ->> 'question_id' = v_q.id::text;
    v_value := null; v_choices := null; v_comment := null;
    begin
      if v_q.kind in ('enps', 'rating', 'single') then
        v_value := (v_a ->> 'value')::integer;
      elsif v_q.kind = 'multi' and jsonb_typeof(v_a -> 'choices') = 'array' then
        select array_agg(distinct c::integer order by c::integer) into v_choices
        from jsonb_array_elements_text(v_a -> 'choices') c;
      elsif v_q.kind = 'comment' then
        v_comment := nullif(btrim(coalesce(v_a ->> 'comment', '')), '');
      end if;
    exception when invalid_text_representation or numeric_value_out_of_range then
      raise exception 'invalid_answer' using errcode = 'AT422';
    end;
    v_n := cardinality(v_q.options);
    if v_q.kind <> 'comment' and v_value is null and coalesce(cardinality(v_choices), 0) = 0 then
      raise exception 'missing_answer' using errcode = 'AT422';
    end if;
    if (v_q.kind = 'enps' and v_value not between 0 and 10)
       or (v_q.kind = 'rating' and v_value not between 1 and 5)
       or (v_q.kind = 'single' and v_value not between 0 and v_n - 1)
       or (v_q.kind = 'multi' and (v_choices[1] < 0 or v_choices[cardinality(v_choices)] > v_n - 1)) then
      raise exception 'invalid_answer' using errcode = 'AT422';
    end if;
    if char_length(v_comment) > 2000 then
      raise exception 'comment_too_long' using errcode = 'AT422';
    end if;
    if v_q.kind <> 'comment' or v_comment is not null then
      insert into survey_answers (response_id, question_id, value, choices, comment)
      values (v_response, v_q.id, v_value, v_choices, v_comment);
    end if;
  end loop;

  perform sv_done(p_round_id, p_actor_id);
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Managing
-- ---------------------------------------------------------------------------------------------

create or replace function sv_templates(p_actor_id uuid)
returns table (key text, name text, questions jsonb)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  if not sv_can_manage(p_actor_id) then
    raise exception 'forbidden' using errcode = 'AT403';
  end if;
  return query select t.key, t.name, t.questions from survey_templates t order by t.position;
end;
$$;

-- Every survey, with its current round: the open one, else the next, else the last.
-- state: draft, scheduled (nothing open yet, or between rounds), open or closed.
create or replace function sv_list(p_actor_id uuid)
returns table (
  id uuid, title text, questions integer, repeat_weeks integer, open_days integer,
  audience_all boolean, audience jsonb, state text, round_id uuid, round_number integer,
  opens_on date, closes_on date, next_opens_on date, answered integer, invited integer,
  stopped boolean, editable boolean, author text
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_today date := att_local_today();
begin
  perform app_require_actor(p_actor_id);
  if not sv_can_manage(p_actor_id) then
    raise exception 'forbidden' using errcode = 'AT403';
  end if;
  return query
  with cur as (
    select s.id as survey_id,
           (select r.id from survey_rounds r where r.survey_id = s.id
            order by (v_today between r.opens_on and r.closes_on) desc,
                     (r.opens_on > v_today) desc,
                     case when r.opens_on > v_today then r.opens_on end,
                     r.number desc
            limit 1) as round_id
    from surveys s
  )
  select s.id, s.title,
         (select count(*)::int from survey_questions q where q.survey_id = s.id),
         s.repeat_weeks, s.open_days, s.audience_all, sv_audience_json(s.id),
         case
           when s.draft then 'draft'
           when v_today between r.opens_on and r.closes_on then 'open'
           when r.opens_on > v_today then 'scheduled'
           when s.repeat_weeks is not null and s.stopped_at is null then 'scheduled'
           else 'closed'
         end,
         r.id, r.number,
         coalesce(r.opens_on, s.opens_on),
         coalesce(r.closes_on, s.closes_on, s.opens_on + s.open_days - 1),
         case when s.repeat_weeks is not null and s.stopped_at is null and not s.draft
                   and r.opens_on <= v_today
              then r.opens_on + s.repeat_weeks * 7 end,
         (select count(*)::int from survey_responses x where x.round_id = r.id),
         case when r.id is null then 0
              else coalesce(r.invited, (select count(*)::int from sv_people(s.id))) end,
         s.stopped_at is not null,
         s.draft or not sv_started(s.id),
         au.name
  from surveys s
  join cur c on c.survey_id = s.id
  left join survey_rounds r on r.id = c.round_id
  join employees a on a.id = s.created_by
  join users au on au.id = a.user_id
  order by case
             when s.draft then 2
             when v_today between r.opens_on and r.closes_on then 0
             else 1
           end,
           coalesce(r.opens_on, s.opens_on) desc, s.created_at desc;
end;
$$;

-- One survey, to edit.
create or replace function sv_get(p_actor_id uuid, p_id uuid)
returns table (
  id uuid, title text, about text, repeat_weeks integer, opens_on date, closes_on date,
  open_days integer, remind boolean, audience_all boolean, audience jsonb, questions jsonb,
  draft boolean, editable boolean
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  if not sv_can_manage(p_actor_id) then
    raise exception 'forbidden' using errcode = 'AT403';
  end if;
  return query
  select s.id, s.title, s.about, s.repeat_weeks, s.opens_on, s.closes_on, s.open_days, s.remind,
         s.audience_all, sv_audience_json(s.id),
         coalesce((select jsonb_agg(jsonb_build_object('kind', q.kind, 'text', q.text,
                     'low', q.low_label, 'high', q.high_label, 'options', to_jsonb(q.options))
                     order by q.position)
                   from survey_questions q where q.survey_id = s.id), '[]'::jsonb),
         s.draft, s.draft or not sv_started(s.id)
  from surveys s where s.id = p_id;
end;
$$;

-- Creates (p_id null) or changes a survey that hasn't started. p_questions:
-- [{kind, text, low?, high?, options?}]; p_audience: [{kind, id}] when not for everyone.
-- p_schedule false keeps it a draft; true schedules its first round.
create or replace function sv_save(
  p_actor_id     uuid,
  p_id           uuid,
  p_title        text,
  p_about        text,
  p_repeat_weeks integer,
  p_opens_on     date,
  p_closes_on    date,
  p_open_days    integer,
  p_remind       boolean,
  p_all          boolean,
  p_audience     jsonb,
  p_questions    jsonb,
  p_schedule     boolean
)
returns table (id uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me     uuid := app_actor_employee(p_actor_id);
  v_today  date := att_local_today();
  v_id     uuid;
  v_title  text := btrim(coalesce(p_title, ''));
  v_about  text := btrim(coalesce(p_about, ''));
  v_aud    jsonb := case when p_all then '[]'::jsonb else coalesce(p_audience, '[]'::jsonb) end;
  v_qs     jsonb := coalesce(p_questions, '[]'::jsonb);
  v_q      jsonb;
  v_kind   text;
  v_opts   text[];
  v_pos    integer := 0;
  v_reach  integer;
  v_closes date;
begin
  perform app_require_actor(p_actor_id);
  if not sv_can_manage(p_actor_id) then
    raise exception 'forbidden' using errcode = 'AT403';
  end if;
  if char_length(v_title) = 0 or char_length(v_title) > 120 then
    raise exception 'invalid_title' using errcode = 'AT422';
  end if;
  if char_length(v_about) > 1000 then
    raise exception 'about_too_long' using errcode = 'AT422';
  end if;

  -- When.
  if p_opens_on is null then
    raise exception 'needs_dates' using errcode = 'AT422';
  end if;
  if p_schedule and p_opens_on < v_today then
    raise exception 'in_the_past' using errcode = 'AT422';
  end if;
  if p_repeat_weeks is null then
    if p_closes_on is null or p_closes_on < p_opens_on then
      raise exception 'closes_before_opens' using errcode = 'AT422';
    end if;
    if p_closes_on > p_opens_on + 60 then
      raise exception 'too_long_open' using errcode = 'AT422';
    end if;
    v_closes := p_closes_on;
  else
    if p_repeat_weeks not in (1, 2, 4) then
      raise exception 'invalid_repeat' using errcode = 'AT422';
    end if;
    if p_open_days is null or p_open_days < 1 or p_open_days > 14
       or p_open_days >= p_repeat_weeks * 7 then
      raise exception 'invalid_open_days' using errcode = 'AT422';
    end if;
    v_closes := p_opens_on + p_open_days - 1;
  end if;

  -- Questions.
  if jsonb_typeof(v_qs) <> 'array' or jsonb_array_length(v_qs) = 0 then
    raise exception 'no_questions' using errcode = 'AT422';
  end if;
  if jsonb_array_length(v_qs) > 20 then
    raise exception 'too_many_questions' using errcode = 'AT422';
  end if;
  for v_q in select x from jsonb_array_elements(v_qs) x loop
    v_kind := v_q ->> 'kind';
    if v_kind is null or v_kind not in ('enps', 'rating', 'single', 'multi', 'comment')
       or char_length(btrim(coalesce(v_q ->> 'text', ''))) not between 1 and 300
       or char_length(btrim(coalesce(v_q ->> 'low', ''))) > 40
       or char_length(btrim(coalesce(v_q ->> 'high', ''))) > 40 then
      raise exception 'invalid_question' using errcode = 'AT422';
    end if;
    if v_kind in ('single', 'multi') then
      if jsonb_typeof(v_q -> 'options') <> 'array' then
        raise exception 'invalid_options' using errcode = 'AT422';
      end if;
      select array_agg(btrim(o)) into v_opts from jsonb_array_elements_text(v_q -> 'options') o;
      if coalesce(cardinality(v_opts), 0) not between 2 and 8
         or exists (select 1 from unnest(v_opts) o where char_length(o) not between 1 and 80)
         or (select count(distinct lower(o)) from unnest(v_opts) o) <> cardinality(v_opts) then
        raise exception 'invalid_options' using errcode = 'AT422';
      end if;
    end if;
  end loop;

  -- Who's asked: groups of 5 or more, and 5 or more people in all, so nobody can be picked out.
  if not p_all and jsonb_array_length(v_aud) = 0 then
    raise exception 'no_audience' using errcode = 'AT422';
  end if;
  if jsonb_typeof(v_aud) <> 'array' or jsonb_array_length(v_aud) > 50 or exists (
       select 1 from jsonb_to_recordset(v_aud) as x(kind text, id uuid)
       where x.kind is null or x.id is null
          or x.kind not in ('department', 'location', 'team')
          or (x.kind = 'department' and not exists (select 1 from departments d where d.id = x.id))
          or (x.kind = 'location' and not exists (select 1 from locations l where l.id = x.id))
          or (x.kind = 'team' and not exists (select 1 from teams t where t.id = x.id))) then
    raise exception 'invalid_audience' using errcode = 'AT422';
  end if;
  if exists (
       select 1 from jsonb_to_recordset(v_aud) as x(kind text, id uuid)
       where (select count(*) from employees e
              where e.status in ('active', 'notice_period') and e.archived_at is null
                and ((x.kind = 'department' and e.department_id = x.id)
                  or (x.kind = 'location' and e.location_id = x.id)
                  or (x.kind = 'team' and e.team_id = x.id))) < 5) then
    raise exception 'group_too_small' using errcode = 'AT422';
  end if;
  select count(*) into v_reach from employees e
  where e.status in ('active', 'notice_period') and e.archived_at is null
    and (p_all or exists (
      select 1 from jsonb_to_recordset(v_aud) as x(kind text, id uuid)
      where (x.kind = 'department' and x.id = e.department_id)
         or (x.kind = 'location' and x.id = e.location_id)
         or (x.kind = 'team' and x.id = e.team_id)));
  if v_reach < 5 then
    raise exception 'too_few_people' using errcode = 'AT422';
  end if;

  if p_id is null then
    insert into surveys (title, about, created_by, draft, repeat_weeks, opens_on, closes_on,
                         open_days, remind, audience_all)
    values (v_title, v_about, v_me, not p_schedule, p_repeat_weeks, p_opens_on,
            case when p_repeat_weeks is null then p_closes_on end,
            case when p_repeat_weeks is not null then p_open_days end,
            coalesce(p_remind, true), p_all)
    returning surveys.id into v_id;
  else
    perform 1 from surveys s where s.id = p_id for update;
    if not found then
      raise exception 'not_found' using errcode = 'AT422';
    end if;
    if sv_started(p_id) then
      raise exception 'started' using errcode = 'AT422';
    end if;
    v_id := p_id;
    update surveys s
    set title = v_title, about = v_about, draft = not p_schedule, repeat_weeks = p_repeat_weeks,
        opens_on = p_opens_on,
        closes_on = case when p_repeat_weeks is null then p_closes_on end,
        open_days = case when p_repeat_weeks is not null then p_open_days end,
        remind = coalesce(p_remind, true), audience_all = p_all, updated_at = now()
    where s.id = p_id;
    delete from survey_rounds r where r.survey_id = v_id;
    delete from survey_questions q where q.survey_id = v_id;
    delete from survey_audience x where x.survey_id = v_id;
  end if;

  insert into survey_audience (survey_id, kind, ref_id)
  select distinct v_id, x.kind, x.id from jsonb_to_recordset(v_aud) as x(kind text, id uuid);

  for v_q in select x from jsonb_array_elements(v_qs) x loop
    v_pos := v_pos + 1;
    v_kind := v_q ->> 'kind';
    insert into survey_questions (survey_id, position, kind, text, low_label, high_label, options)
    values (v_id, v_pos, v_kind::survey_question_kind, btrim(v_q ->> 'text'),
            case when v_kind = 'rating' then nullif(btrim(coalesce(v_q ->> 'low', '')), '') end,
            case when v_kind = 'rating' then nullif(btrim(coalesce(v_q ->> 'high', '')), '') end,
            case when v_kind in ('single', 'multi')
                 then (select array_agg(btrim(o)) from jsonb_array_elements_text(v_q -> 'options') o)
                 else '{}' end);
  end loop;

  if p_schedule then
    insert into survey_rounds (survey_id, number, opens_on, closes_on)
    values (v_id, 1, p_opens_on, v_closes);
  end if;

  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (p_actor_id, case when p_id is null then 'survey.created' else 'survey.updated' end,
          'survey', v_id, jsonb_build_object('scheduled', p_schedule));
  return query select v_id;
end;
$$;

-- Stops a repeating survey: no more rounds. A round open now stays open until it closes.
create or replace function sv_stop(p_actor_id uuid, p_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_survey surveys;
begin
  perform app_require_actor(p_actor_id);
  if not sv_can_manage(p_actor_id) then
    raise exception 'forbidden' using errcode = 'AT403';
  end if;
  select * into v_survey from surveys s where s.id = p_id for update;
  if v_survey.id is null then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  if v_survey.repeat_weeks is null or v_survey.draft or v_survey.stopped_at is not null then
    raise exception 'not_repeating' using errcode = 'AT422';
  end if;
  update surveys s set stopped_at = now(), updated_at = now() where s.id = p_id;
  delete from survey_rounds r
  where r.survey_id = p_id and r.opened_at is null and r.opens_on > att_local_today();
  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (p_actor_id, 'survey.stopped', 'survey', p_id, '{}'::jsonb);
end;
$$;

-- Deletes a survey nobody has seen yet (a draft, or scheduled and not open).
create or replace function sv_delete(p_actor_id uuid, p_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  if not sv_can_manage(p_actor_id) then
    raise exception 'forbidden' using errcode = 'AT403';
  end if;
  perform 1 from surveys s where s.id = p_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  if sv_started(p_id) then
    raise exception 'started' using errcode = 'AT422';
  end if;
  delete from surveys s where s.id = p_id;
  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (p_actor_id, 'survey.deleted', 'survey', p_id, '{}'::jsonb);
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- The daily job (also run when a survey is scheduled and when the bell opens)
-- ---------------------------------------------------------------------------------------------

-- Adds the next round of repeating surveys when it's due, tells people when a round opens,
-- reminds those who haven't answered two days before it closes, and clears the "Needs you"
-- items of rounds that have closed. Safe to run again. p_today: for tests; null is today.
create or replace function job_surveys_run(p_today date)
returns table (opened integer, reminded integer, finished integer)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_today    date := coalesce(p_today, att_local_today());
  v_s        surveys;
  v_last     survey_rounds;
  v_next     date;
  v_r        survey_rounds;
  v_title    text;
  v_opened   integer := 0;
  v_reminded integer := 0;
  v_finished integer := 0;
begin
  -- 1. Next rounds. A missed round (the job didn't run) is skipped, not opened late.
  for v_s in
    select * from surveys s
    where not s.draft and s.repeat_weeks is not null and s.stopped_at is null
    for update skip locked
  loop
    select * into v_last from survey_rounds r where r.survey_id = v_s.id order by r.number desc limit 1;
    continue when v_last.id is null;
    v_next := v_last.opens_on + v_s.repeat_weeks * 7;
    while v_next + v_s.open_days - 1 < v_today loop
      v_next := v_next + v_s.repeat_weeks * 7;
    end loop;
    if v_next <= v_today then
      insert into survey_rounds (survey_id, number, opens_on, closes_on)
      values (v_s.id, v_last.number + 1, v_next, v_next + v_s.open_days - 1);
    end if;
  end loop;

  -- 2. Rounds that open today (or opened while the job wasn't running).
  for v_r in
    select r.* from survey_rounds r join surveys s on s.id = r.survey_id
    where not s.draft and r.opened_at is null and r.finished_at is null
      and v_today between r.opens_on and r.closes_on
    for update of r skip locked
  loop
    select s.title into v_title from surveys s where s.id = v_r.survey_id;
    insert into notifications (user_id, kind, type, lead, bold, rest, link, ref, needs_action,
                               email_state)
    select p.user_id, 'company', 'survey.open', 'Please answer ', left(v_title, 200),
           ' by ' || notify_day(v_r.closes_on) || '. It''s anonymous.',
           '/surveys?round=' || v_r.id, 'survey:' || v_r.id, true,
           case when notifications_wants_email(p.user_id, 'company')
                then 'pending'::notification_email_state else 'none' end
    from sv_people(v_r.survey_id) p
    where not exists (select 1 from survey_participants x
                      where x.round_id = v_r.id and x.employee_id = p.employee_id);
    update survey_rounds r
    set opened_at = now(), invited = (select count(*)::int from sv_people(v_r.survey_id))
    where r.id = v_r.id;
    v_opened := v_opened + 1;
  end loop;

  -- 3. Reminders, two days before closing, to people who haven't answered. Not on the day it
  -- opened: they've just been told.
  for v_r in
    select r.* from survey_rounds r join surveys s on s.id = r.survey_id
    where s.remind and r.opened_at is not null and r.reminded_at is null and r.finished_at is null
      and v_today between r.closes_on - 2 and r.closes_on
      and (r.opened_at at time zone 'Asia/Kolkata')::date < v_today
    for update of r skip locked
  loop
    select s.title into v_title from surveys s where s.id = v_r.survey_id;
    -- The reminder takes over from the first notice.
    update notifications n set done_at = clock_timestamp()
    where n.ref = 'survey:' || v_r.id and n.needs_action and n.done_at is null;
    insert into notifications (user_id, kind, type, lead, bold, rest, link, ref, needs_action,
                               email_state)
    select p.user_id, 'company', 'survey.reminder', 'Reminder: ', left(v_title, 200),
           ' closes ' || notify_day(v_r.closes_on) || '. It takes a couple of minutes.',
           '/surveys?round=' || v_r.id, 'survey:' || v_r.id || ':reminder', true,
           case when notifications_wants_email(p.user_id, 'company')
                then 'pending'::notification_email_state else 'none' end
    from sv_people(v_r.survey_id) p
    where not exists (select 1 from survey_participants x
                      where x.round_id = v_r.id and x.employee_id = p.employee_id);
    update survey_rounds r set reminded_at = now() where r.id = v_r.id;
    v_reminded := v_reminded + 1;
  end loop;

  -- 4. Closed rounds: nothing left to answer.
  for v_r in
    select r.* from survey_rounds r
    where r.finished_at is null and r.closes_on < v_today
    for update skip locked
  loop
    perform sv_done(v_r.id, null);
    update survey_rounds r set finished_at = now() where r.id = v_r.id;
    v_finished := v_finished + 1;
  end loop;

  return query select v_opened, v_reminded, v_finished;
end;
$$;
