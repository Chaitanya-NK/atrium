-- 0037: "write the first-week plan" ticks itself when the manager saves the plan. On its own:
-- a new enum value can't be used in the transaction that adds it.

alter type onboarding_link add value 'plan';
