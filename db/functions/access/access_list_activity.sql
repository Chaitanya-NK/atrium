create or replace function access_list_activity(p_actor_id uuid)
returns table (id bigint, created_at text, actor_name text, target_name text, added text[], removed text[])
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_scope_all(p_actor_id, 'access.role.read');

  return query
  select a.id,
         to_char(a.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
         au.name, tu.name,
         array(select jsonb_array_elements_text(a.details -> 'added')),
         array(select jsonb_array_elements_text(a.details -> 'removed'))
  from audit_log a
  left join users au on au.id = a.actor_id
  left join users tu on tu.id = a.entity_id
  where a.action = 'roles.changed'
  order by a.created_at desc
  limit 20;
end;
$$;