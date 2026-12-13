create or replace function auth_record_failed_login(
  p_user_id uuid,
  p_max_attempts int,
  p_lock_minutes int
)
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  update users
  set failed_logins = case when failed_logins + 1 >= p_max_attempts then 0 else failed_logins + 1 end,
      locked_until  = case when failed_logins + 1 >= p_max_attempts
                           then now() + make_interval(mins => p_lock_minutes)
                           else locked_until end
  where id = p_user_id;
$$;