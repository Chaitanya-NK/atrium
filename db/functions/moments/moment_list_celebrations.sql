drop function if exists moment_list_celebrations(uuid, date);

create or replace function moment_list_celebrations(p_actor_id uuid, p_today date)
returns table (
  kind text, employee_id uuid, name text, title text, years int, on_date text,
  is_me boolean, wish_count int, wished_by_me boolean, wishers jsonb
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me   uuid     := app_actor_employee(p_actor_id);
  v_year smallint := extract(year from p_today);
begin
  perform app_require_actor(p_actor_id);

  return query
  select
    c.kind, c.employee_id, c.name, c.title, c.years, c.on_date,
    c.employee_id = v_me,
    (select count(*)::int from celebration_wishes w
     where w.celebrant_id = c.employee_id and w.kind::text = c.kind and w.year = v_year),
    exists (select 1 from celebration_wishes w
            where w.celebrant_id = c.employee_id and w.kind::text = c.kind and w.year = v_year
              and w.wisher_id = v_me),
    -- The three most recent wishers, for the avatar stack.
    coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name) order by x.created_at desc)
              from (select we.id, wu.name, w.created_at
                    from celebration_wishes w
                    join employees we on we.id = w.wisher_id
                    join users wu     on wu.id = we.user_id
                    where w.celebrant_id = c.employee_id and w.kind::text = c.kind and w.year = v_year
                    order by w.created_at desc
                    limit 3) x), '[]'::jsonb)
  from (
    select 'birthday'::text as kind, e.id as employee_id, u.name, e.title,
           null::int as years, p_today::text as on_date, 1 as sort
    from employees e join users u on u.id = e.user_id
    -- People working their notice still celebrate: they leave on their last day, not before.
    where e.status in ('active', 'notice_period') and e.archived_at is null
      and e.birth_date is not null
      and (to_char(e.birth_date, 'MM-DD') = to_char(p_today, 'MM-DD')
           or (to_char(e.birth_date, 'MM-DD') = '02-29'
               and to_char(p_today, 'MM-DD') = '02-28'
               and to_char(p_today + 1, 'MM-DD') = '03-01'))

    union all

    select 'anniversary', e.id, u.name, e.title,
           extract(year from age(p_today, e.join_date))::int, p_today::text, 2
    from employees e join users u on u.id = e.user_id
    where e.status in ('active', 'notice_period') and e.archived_at is null
      and e.join_date < p_today
      and to_char(e.join_date, 'MM-DD') = to_char(p_today, 'MM-DD')

    union all

    select 'new_joiner', e.id, u.name, e.title, null, e.join_date::text, 3
    from employees e join users u on u.id = e.user_id
    where e.status = 'active' and e.archived_at is null
      and e.join_date between p_today and p_today + 7
  ) c
  order by c.sort, c.on_date, c.name
  limit 12;
end;
$$;