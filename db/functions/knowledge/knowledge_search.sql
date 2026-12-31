-- Knowledge base search: published entries this person may read, by full text (title first)
-- with prefixes for what's still being typed, and typo-tolerant titles.

-- Words typed so far as a prefix query: "vpn hom" → 'vpn':* & 'hom':*. Null when nothing usable.
create or replace function kb_prefix_query(p_query text)
returns tsquery
language sql
immutable
set search_path = public, pg_temp
as $$
  select case when count(*) = 0 then null
              else to_tsquery('simple', string_agg(w || ':*', ' & ')) end
  from regexp_split_to_table(lower(coalesce(p_query, '')), '[^a-z0-9]+') w
  where w <> '';
$$;
revoke execute on function kb_prefix_query(text) from public, app_exec;

-- A short piece of text around the match, with «» around the matched words.
create or replace function kb_snippet(p_text text, p_query tsquery)
returns text
language sql
stable
set search_path = public, pg_temp
as $$
  select ts_headline('english', translate(p_text, '«»', '""'), p_query,
                     'MaxWords=22, MinWords=8, ShortWord=2, StartSel=«, StopSel=», MaxFragments=1');
$$;
revoke execute on function kb_snippet(text, tsquery) from public, app_exec;

-- Search. p_space narrows it to one space (null: all).
create or replace function kb_search(p_actor_id uuid, p_query text, p_space ticket_team, p_limit integer)
returns table (id uuid, space ticket_team, kind kb_kind, title text, snippet text, rank real)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me    uuid := app_actor_employee(p_actor_id);
  v_q     text := btrim(coalesce(p_query, ''));
  v_full  tsquery;
  v_pref  tsquery;
  v_any   tsquery;
  v_limit integer := least(greatest(coalesce(p_limit, 10), 1), 30);
begin
  perform app_require_actor(p_actor_id);
  if char_length(v_q) = 0 or char_length(v_q) > 100 then
    return;
  end if;
  v_full := websearch_to_tsquery('english', v_q);
  v_pref := kb_prefix_query(v_q);
  -- Any one of the words, for a query where one word is misspelt ("vpn conect"): ranked lower.
  select to_tsquery('english', string_agg(quote_literal(l.lexeme), ' | '))
  into v_any
  from unnest(to_tsvector('english', v_q)) l;
  return query
  with hits as (
    select k.*,
           ts_rank(k.search, v_full) + coalesce(ts_rank(k.search, v_pref), 0) * 0.5
             + coalesce(ts_rank(k.search, v_any), 0) * 0.3
             + word_similarity(lower(v_q), lower(k.title)) * 0.4
             + case when lower(k.title) like lower(search_like_escape(v_q)) || '%' then 0.5 else 0 end
             as score
    from kb_entries k
    where k.published_at is not null
      and (p_space is null or k.space = p_space)
      and (k.search @@ v_full
           or (v_any is not null and k.search @@ v_any)
           or (v_pref is not null and to_tsvector('simple', k.title || ' ' || k.body_text) @@ v_pref)
           or (char_length(v_q) >= 3 and word_similarity(lower(v_q), lower(k.title)) >= 0.5))
      and kb_for(k.id, v_me)
  )
  select h.id, h.space, h.kind, h.title,
         case when h.kind = 'faq' then left(h.body, 220)
              else kb_snippet(h.body_text, coalesce(v_any, v_pref, v_full)) end,
         h.score::real
  from hits h
  order by h.score desc, h.title
  limit v_limit;
end;
$$;

-- Entries that might answer a helpdesk ticket while it's being written: any of its words
-- (longer than three letters), the ticket's own team first. Up to three.
create or replace function kb_suggest(p_actor_id uuid, p_team ticket_team, p_text text)
returns table (id uuid, space ticket_team, kind kb_kind, title text, snippet text)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_me  uuid := app_actor_employee(p_actor_id);
  v_any tsquery;
begin
  perform app_require_actor(p_actor_id);
  select to_tsquery('english', string_agg(quote_literal(l.lexeme), ' | '))
  into v_any
  from unnest(to_tsvector('english', left(coalesce(p_text, ''), 2000))) l
  where char_length(l.lexeme) > 3;
  if v_any is null then
    return;
  end if;
  return query
  select k.id, k.space, k.kind, k.title,
         case when k.kind = 'faq' then left(k.body, 160) else kb_snippet(k.body_text, v_any) end
  from kb_entries k
  where k.published_at is not null and k.search @@ v_any and kb_for(k.id, v_me)
  order by (k.space = p_team) desc, ts_rank(k.search, v_any) desc, k.title
  limit 3;
end;
$$;
