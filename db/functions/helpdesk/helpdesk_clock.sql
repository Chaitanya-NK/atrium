-- The due-time clock. Internal.

-- When the first reply and the fix are due, given how long the ticket waited on the person.
create or replace function helpdesk_due(
  p_priority      ticket_priority,
  p_created_at    timestamptz,
  p_paused        int,
  p_waiting_since timestamptz,
  p_now           timestamptz,
  out reply_due timestamptz,
  out fix_due   timestamptz
)
language sql
stable
set search_path = public, pg_temp
as $$
  select p_created_at + make_interval(mins => t.reply_minutes),
         p_created_at + make_interval(mins => t.fix_minutes)
           + make_interval(secs => p_paused
                                   + coalesce(extract(epoch from p_now - p_waiting_since)::int, 0))
  from ticket_priority_targets t
  where t.priority = p_priority;
$$;
revoke execute on function helpdesk_due(ticket_priority, timestamptz, int, timestamptz, timestamptz) from public, app_exec;

-- Keeps the clock right on every status change: pauses while waiting on the person, and notes
-- whether a ticket was fixed late when it's resolved.
create or replace function helpdesk_ticket_clock()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.status is distinct from old.status then
    if old.status = 'waiting' and old.waiting_since is not null then
      new.paused_seconds := old.paused_seconds + greatest(0, extract(epoch from now() - old.waiting_since)::int);
      new.waiting_since := null;
    end if;
    if new.status = 'waiting' then
      new.waiting_since := now();
    end if;
    if new.status = 'resolved' then
      new.fixed_late := coalesce(new.resolved_at, now()) >
        (helpdesk_due(new.priority, new.created_at, new.paused_seconds, null, now())).fix_due;
    elsif new.status <> 'closed' then
      new.fixed_late := null;
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function helpdesk_ticket_clock() from public, app_exec;

drop trigger if exists tickets_clock on tickets;
create trigger tickets_clock before update of status on tickets
for each row execute function helpdesk_ticket_clock();

-- The person can rate while it's resolved, and for a week after it closes.
create or replace function helpdesk_can_rate(p_status ticket_status, p_closed_at timestamptz)
returns boolean
language sql
stable
set search_path = public, pg_temp
as $$
  select p_status = 'resolved' or (p_status = 'closed' and p_closed_at > now() - interval '7 days');
$$;
revoke execute on function helpdesk_can_rate(ticket_status, timestamptz) from public, app_exec;
