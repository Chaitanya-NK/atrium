-- 0019: password reset

-- "This person's live reset links": checked on every request and every reset.
create index auth_tokens_live_idx on auth_tokens (user_id, purpose, created_at desc)
  where used_at is null;
