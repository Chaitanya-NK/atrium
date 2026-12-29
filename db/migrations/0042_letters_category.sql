-- 0042: a "Letters" category in documents, for relieving and experience letters (and offer letters
-- later). Its own migration: a new enum value can't be used in the transaction that adds it.
alter type document_category add value 'letters';
