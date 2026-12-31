-- 0053: searching the knowledge base. Words in the title count most; the body counts too.
-- Titles also get a trigram index so a typo ("vpm") still finds them.

alter table kb_entries add column search tsvector
  generated always as (setweight(to_tsvector('english', title), 'A')
                       || setweight(to_tsvector('english', body_text), 'B')) stored;
create index kb_entries_search_idx on kb_entries using gin (search);
create index kb_entries_title_trgm_idx on kb_entries using gin (lower(title) gin_trgm_ops);
