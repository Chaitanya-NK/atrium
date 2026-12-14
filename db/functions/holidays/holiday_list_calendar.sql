create or replace function holiday_list_calendar(p_actor_id uuid, p_from date, p_to date)
returns table (id uuid, kind text, title text, start_date text, end_date text, status text)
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

  if p_to < p_from or p_to - p_from > 800 then
    raise exception 'invalid_range' using errcode = 'AT422';
  end if;

  return query
  select h.id, 'holiday'::text, h.name, h.date::text, h.date::text, null::text
  from holidays h
  where h.date between p_from and p_to
    and (h.location_id is null
         or h.location_id = (select location_id from employees where id = v_me))

  union all

  select r.id, 'leave'::text, lt.name, r.start_date::text, r.end_date::text, r.status::text
  from leave_requests r
  join leave_types lt on lt.id = r.leave_type_id
  where r.employee_id = v_me
    and r.status in ('pending', 'approved')
    and r.start_date <= p_to and r.end_date >= p_from

  order by 4;
end;
$$;