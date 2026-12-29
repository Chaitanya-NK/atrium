-- 0048: a notification kind for announcements and company events. On its own: a new enum
-- value can't be used in the same transaction that adds it.
alter type notification_kind add value if not exists 'company' before 'security';
