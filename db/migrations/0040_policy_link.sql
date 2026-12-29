-- 0040: a joiner's "read and confirm the company policies" to-do ticks itself once every policy
-- that asks for it is confirmed. On its own: a new enum value can't be used in the transaction
-- that adds it.

alter type onboarding_link add value 'policies';
