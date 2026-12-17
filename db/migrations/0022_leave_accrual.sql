-- 0022: leave builds up month by month, and earned leave carries into the new year.
-- A daily job (job_run_leave_accrual) does the crediting; this sets the rules it follows.

-- 1.25 days a month needs two decimals.
alter table leave_balances
  alter column accrued type numeric(5,2),
  alter column used    type numeric(5,2);

-- How each type is granted:
--   monthly: yearly_quota / 12 at the start of every month
--   yearly:  the whole quota up front in January (prorated for joiners)
--   none:    never granted automatically (comp off, unpaid)
alter table leave_types
  add column accrual text not null default 'yearly'
    check (accrual in ('monthly', 'yearly', 'none')),
  -- Most days that roll over into the next year. 0: unused leave lapses on 31 Dec.
  add column carry_forward_max numeric(4,1) not null default 0 check (carry_forward_max >= 0);

update leave_types set accrual = 'monthly' where code in ('casual', 'earned');
update leave_types set accrual = 'none'    where code in ('comp_off', 'unpaid');
update leave_types set carry_forward_max = 10 where code = 'earned';

-- One row: from which month the job credits leave. It starts with next year: this year's
-- balances stay exactly as they were granted, so nothing is credited twice.
create table leave_policy (
  id            boolean primary key default true check (id),
  accrual_start date not null check (accrual_start = date_trunc('month', accrual_start)::date)
);
insert into leave_policy (accrual_start)
values ((date_trunc('year', current_date) + interval '1 year')::date);

-- Anything already granted for next year onwards (the demo seed did) is the job's to credit now.
update leave_balances set accrued = 0
where year >= extract(year from current_date)::int + 1;

-- Every credit the job makes, once: the key stops a second run (or a second server) crediting
-- the same month twice. Also the answer to "where did my 1.25 days come from?".
create table leave_accruals (
  employee_id   uuid not null references employees (id) on delete cascade,
  leave_type_id uuid not null references leave_types (id),
  period        date not null,  -- first day of the month the credit is for
  kind          text not null check (kind in ('monthly', 'yearly', 'carry_forward')),
  days          numeric(5,2) not null check (days > 0),
  created_at    timestamptz not null default now(),
  primary key (employee_id, leave_type_id, period, kind)
);
