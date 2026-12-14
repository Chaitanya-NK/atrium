-- Background jobs: no actor. Only the cleanup job (script now, cron route later) calls these.

create or replace function job_count_stale_uploads(p_older_than interval)
returns table (stale int)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  return query
  select count(*)::int from uploads u
  where (u.status = 'pending' and u.created_at < now() - p_older_than) or u.status = 'expired';
end;
$$;

-- Marks stale uploads 'expired' and returns them. Also returns rows already expired by an
-- earlier run that didn't finish, so the job heals itself.
create or replace function job_claim_stale_uploads(p_older_than interval, p_limit int)
returns table (id uuid, storage_key text)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  return query
  update uploads u
  set status = 'expired'
  where u.id in (
    select x.id from uploads x
    where (x.status = 'pending' and x.created_at < now() - p_older_than) or x.status = 'expired'
    order by x.created_at
    limit least(greatest(p_limit, 1), 1000)
    for update skip locked
  )
  returning u.id, u.storage_key;
end;
$$;

-- Removes rows the job has claimed and whose files are gone.
create or replace function job_delete_uploads(p_ids uuid[])
returns table (deleted int)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  return query
  with gone as (
    delete from uploads u where u.id = any(p_ids) and u.status = 'expired' returning 1
  )
  select count(*)::int from gone;
end;
$$;

-- Of the given storage keys, which does no uploads row know about?
create or replace function job_unknown_storage_keys(p_keys text[])
returns table (storage_key text)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  return query
  select k from unnest(p_keys) as k
  where not exists (select 1 from uploads u where u.storage_key = k);
end;
$$;