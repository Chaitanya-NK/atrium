-- 0031: a Facilities role, for the people who look after the offices. A new enum value can't be
-- used in the transaction that adds it, so the role row and its permissions come in 0032.
alter type role_key add value if not exists 'facilities';
