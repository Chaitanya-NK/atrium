-- Everything someone posted, and every kudos they gave or received, newest first.
-- Each row is the same card as the profile's Recent moments (app_moment_summary).
-- Paging: pass the last row's created_at and id to get the next page.
create or replace function people_list_moments(
  p_actor_id uuid,
  p_employee_id uuid,
  p_before timestamptz,
  p_before_id uuid,
  p_limit integer
)
returns table (card jsonb)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);

  return query
  select app_moment_summary(
           m.id,
           case when m.kudos_to = p_employee_id then 'kudos_received'
                when m.kind = 'kudos' then 'kudos_given'
                else 'post' end)
  from moments m
  where (m.author_id = p_employee_id or m.kudos_to = p_employee_id)
    and (p_before is null or (m.created_at, m.id) < (p_before, p_before_id))
  order by m.created_at desc, m.id desc
  limit least(greatest(p_limit, 1), 50);
end;
$$;
