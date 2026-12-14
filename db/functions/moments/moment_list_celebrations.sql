create or replace function moment_list_celebrations(p_actor_id uuid, p_today date)
returns table (kind text, employee_id uuid, name text, title text, years int, on_date text)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);

  return query
  select c.kind, c.employee_id, c.name, c.title, c.years, c.on_date
  from (
    select 'birthday'::text as kind, e.id as employee_id, u.name, e.title,
           null::int as years, p_today::text as on_date, 1 as sort
    from employees e join users u on u.id = e.user_id
    where e.status = 'active' and e.archived_at is null and e.birth_date is not null
      and (to_char(e.birth_date, 'MM-DD') = to_char(p_today, 'MM-DD')
           -- 29 Feb birthdays are celebrated on 28 Feb in non-leap years.
           or (to_char(e.birth_date, 'MM-DD') = '02-29'
               and to_char(p_today, 'MM-DD') = '02-28'
               and to_char(p_today + 1, 'MM-DD') = '03-01'))

    union all

    select 'anniversary', e.id, u.name, e.title,
           extract(year from age(p_today, e.join_date))::int, p_today::text, 2
    from employees e join users u on u.id = e.user_id
    where e.status = 'active' and e.archived_at is null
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