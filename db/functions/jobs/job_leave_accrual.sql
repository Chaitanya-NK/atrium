-- The daily leave job. Credits everything due up to p_today (the company's today), and only
-- what isn't credited yet, so running it twice a day, or after a missed week, is safe.
--   monthly types: yearly_quota / 12 for each month from the policy start (or January) to now
--   yearly types:  the quota once a year, prorated by the months left from their first month
--   carry forward: in a year fully under the policy, last year's unused days up to the cap
-- A person's first month is the first one they joined by the 15th of. People who have left
-- get nothing; people working their notice still accrue.
-- Returns what it credited, for the job's log.
create or replace function job_run_leave_accrual(p_today date)
returns table (employee_id uuid, name text, leave_type text, kind text, period text, days numeric)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_start      date := (select p.accrual_start from leave_policy p);
  v_year_start date := date_trunc('year', p_today)::date;
  v_month      date := date_trunc('month', p_today)::date;
  v_from       date;
begin
  if v_start is null then
    return;
  end if;
  v_from := greatest(v_year_start, v_start);
  if v_from > v_month then
    return;
  end if;

  return query
  with eligible as (
    select e.id, u.name, e.join_date
    from employees e join users u on u.id = e.user_id
    where e.status in ('active', 'notice_period') and e.archived_at is null
  ),
  months as (
    select g::date as m from generate_series(v_from, v_month, interval '1 month') g
  ),
  worked as (
    select el.id, mo.m from eligible el join months mo on el.join_date <= mo.m + 14
  ),
  candidates as (
    select w.id as employee_id, lt.id as leave_type_id, w.m as period, 'monthly'::text as kind,
           round(lt.yearly_quota / 12, 2) as days
    from worked w cross join leave_types lt
    where lt.accrual = 'monthly' and lt.yearly_quota > 0

    union all

    select f.id, lt.id, f.first_m, 'yearly',
           floor(lt.yearly_quota * (13 - extract(month from f.first_m)) / 12 * 2) / 2
    from (select w.id, min(w.m) as first_m from worked w group by w.id) f
    cross join leave_types lt
    where lt.accrual = 'yearly' and lt.yearly_quota > 0

    union all

    select el.id, lt.id, v_year_start, 'carry_forward',
           least(lt.carry_forward_max, b.accrued - b.used)
    from eligible el
    cross join leave_types lt
    join leave_balances b
      on b.employee_id = el.id and b.leave_type_id = lt.id
     and b.year = extract(year from p_today)::int - 1
    where lt.carry_forward_max > 0
      and v_from = v_year_start
      and b.accrued - b.used > 0
  ),
  inserted as (
    insert into leave_accruals (employee_id, leave_type_id, period, kind, days)
    select c.employee_id, c.leave_type_id, c.period, c.kind, c.days
    from candidates c
    where c.days > 0
    on conflict do nothing
    returning leave_accruals.employee_id, leave_accruals.leave_type_id, leave_accruals.period,
              leave_accruals.kind, leave_accruals.days
  ),
  credited as (
    insert into leave_balances (employee_id, leave_type_id, year, accrued)
    select i.employee_id, i.leave_type_id, extract(year from i.period)::int, sum(i.days)
    from inserted i
    group by 1, 2, 3
    on conflict (employee_id, leave_type_id, year)
    do update set accrued = leave_balances.accrued + excluded.accrued
    returning 1
  )
  select i.employee_id, el.name, lt.code, i.kind, i.period::text, i.days
  from inserted i
  join eligible el    on el.id = i.employee_id
  join leave_types lt on lt.id = i.leave_type_id
  order by el.name, lt.code, i.period;
end;
$$;
