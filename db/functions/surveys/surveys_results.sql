-- Survey results, for survey managers only. A round's answers show only once 5 or more people
-- have answered it, so nobody can be picked out; comments come in a new random order each time.

-- The survey's rounds that have opened, with each one's eNPS and rating averages (when shown).
create or replace function sv_rounds(p_actor_id uuid, p_survey_id uuid)
returns table (
  round_id uuid, number integer, opens_on date, closes_on date, answered integer,
  invited integer, open boolean, shown boolean, enps integer, averages jsonb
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
  with r as (
    select x.*, (select count(*)::int from survey_responses s where s.round_id = x.id) as answered
    from survey_rounds x
    where x.survey_id = p_survey_id and x.opens_on <= v_today
  )
  select r.id, r.number, r.opens_on, r.closes_on, r.answered,
         coalesce(r.invited, (select count(*)::int from sv_people(p_survey_id))),
         v_today <= r.closes_on,
         r.answered >= 5,
         case when r.answered >= 5 then (
           select round(100.0 * (count(*) filter (where a.value >= 9) - count(*) filter (where a.value <= 6))
                        / nullif(count(*), 0))::int
           from survey_answers a
           join survey_responses s on s.id = a.response_id
           join survey_questions q on q.id = a.question_id
           where s.round_id = r.id
             and q.id = (select q2.id from survey_questions q2
                         where q2.survey_id = p_survey_id and q2.kind = 'enps'
                         order by q2.position limit 1))
         end,
         case when r.answered >= 5 then (
           select coalesce(jsonb_object_agg(x.question_id, x.avg), '{}'::jsonb)
           from (select a.question_id, round(avg(a.value), 2) as avg
                 from survey_answers a
                 join survey_responses s on s.id = a.response_id
                 join survey_questions q on q.id = a.question_id
                 where s.round_id = r.id and q.kind = 'rating'
                 group by a.question_id) x)
         else '{}'::jsonb end
  from r
  order by r.number;
end;
$$;

-- One round's results, question by question. counts: eNPS 0–10, rating 1–5, or one per option.
create or replace function sv_results(p_actor_id uuid, p_round_id uuid)
returns table (
  question_id uuid, pos integer, kind survey_question_kind, text text, low_label text,
  high_label text, options text[], responses integer, counts integer[], comments text[]
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_survey uuid;
begin
  perform app_require_actor(p_actor_id);
  if not sv_can_manage(p_actor_id) then
    raise exception 'forbidden' using errcode = 'AT403';
  end if;
  select r.survey_id into v_survey from survey_rounds r where r.id = p_round_id;
  if v_survey is null then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  if (select count(*) from survey_responses s where s.round_id = p_round_id) < 5 then
    raise exception 'hidden' using errcode = 'AT422';
  end if;
  return query
  select q.id, q.position, q.kind, q.text, q.low_label, q.high_label, q.options,
         (select count(*)::int from survey_answers a join survey_responses s on s.id = a.response_id
          where s.round_id = p_round_id and a.question_id = q.id),
         case
           when q.kind in ('enps', 'rating', 'single') then (
             select array_agg((select count(*)::int from survey_answers a
                               join survey_responses s on s.id = a.response_id
                               where s.round_id = p_round_id and a.question_id = q.id
                                 and a.value = v) order by v)
             from generate_series(case when q.kind = 'rating' then 1 else 0 end,
                                  case q.kind when 'enps' then 10 when 'rating' then 5
                                              else cardinality(q.options) - 1 end) v)
           when q.kind = 'multi' then (
             select array_agg((select count(*)::int from survey_answers a
                               join survey_responses s on s.id = a.response_id
                               where s.round_id = p_round_id and a.question_id = q.id
                                 and v = any (a.choices)) order by v)
             from generate_series(0, cardinality(q.options) - 1) v)
           else '{}'::int[]
         end,
         case when q.kind = 'comment' then coalesce((
           select array_agg(a.comment order by random())
           from survey_answers a join survey_responses s on s.id = a.response_id
           where s.round_id = p_round_id and a.question_id = q.id and a.comment is not null), '{}')
         else '{}'::text[] end
  from survey_questions q
  where q.survey_id = v_survey
  order by q.position;
end;
$$;

-- Every answer of a round, one row per person (no names), in random order: for the CSV.
-- answers: {"<question position>": value | [choices] | "comment"}.
create or replace function sv_export(p_actor_id uuid, p_round_id uuid)
returns table (answers jsonb)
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
  if not exists (select 1 from survey_rounds r where r.id = p_round_id) then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  if (select count(*) from survey_responses s where s.round_id = p_round_id) < 5 then
    raise exception 'hidden' using errcode = 'AT422';
  end if;
  return query
  select coalesce((
           select jsonb_object_agg(q.position::text,
                    case q.kind
                      when 'multi' then to_jsonb(a.choices)
                      when 'comment' then to_jsonb(a.comment)
                      else to_jsonb(a.value)
                    end)
           from survey_answers a join survey_questions q on q.id = a.question_id
           where a.response_id = s.id), '{}'::jsonb)
  from survey_responses s
  where s.round_id = p_round_id
  order by random();
end;
$$;
