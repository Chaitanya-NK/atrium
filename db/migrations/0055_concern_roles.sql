-- 0055: two roles for handling concerns (Step 55). On their own: a new enum value can't be used
-- in the same transaction that adds it.
alter type role_key add value if not exists 'internal_committee';
alter type role_key add value if not exists 'ethics_officer';
