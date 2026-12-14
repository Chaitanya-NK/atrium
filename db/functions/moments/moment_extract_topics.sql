-- One definition of "what counts as a #topic", used by moment_create and the seed.
create or replace function moment_extract_topics(p_body text)
returns table (topic text)
language sql
immutable
as $$
  select distinct lower(r.parts[2])
  from regexp_matches(coalesce(p_body, ''), '(^|\s)#([A-Za-z0-9_]{1,40})', 'g') as r(parts);
$$;