-- 0035: more tasks that tick themselves, all the joiner's: sending personal details, bank
-- details, documents and the welcome kit. On their own: a new enum value can't be used in the
-- transaction that adds it.

alter type onboarding_link add value 'personal';
alter type onboarding_link add value 'bank';
alter type onboarding_link add value 'documents';
alter type onboarding_link add value 'kit';
