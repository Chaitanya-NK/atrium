-- 0021: offboarding. HR sets a last working day; until then the person is 'notice_period'
-- (Leaving) and works as normal. The day after, a daily job finishes the exit. Nothing is deleted.

create type exit_reason as enum ('resigned', 'end_of_contract', 'let_go', 'other');

alter table employees
  add column last_working_day date,
  add column exit_reason      exit_reason,
  -- Only HR reads this: never returned by the people or profile functions.
  add column exit_note        text check (char_length(exit_note) <= 1000),
  -- Who takes over their direct reports on the day.
  add column exit_reports_to  uuid references employees (id),
  add constraint employees_exit_complete
    check ((last_working_day is null) = (exit_reason is null));

-- The daily job finds who is due without reading every employee.
create index employees_leaving_idx on employees (last_working_day)
  where status = 'notice_period';

-- Both gain the exit columns: drop them so the functions step can re-create them.
drop function if exists hr_list_employees(uuid, text, text, uuid, uuid);
drop function if exists hr_get_employee(uuid, uuid);
