create or replace function moment_list_trending_topics(p_actor_id uuid)
returns table (topic text, post_count int)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);

  return query
  select t.topic, count(*)::int
  from moment_topics t
  join moments m on m.id = t.moment_id
  where m.created_at > now() - interval '14 days'
  group by t.topic
  order by count(*) desc, t.topic
  limit 6;
end;
$$;