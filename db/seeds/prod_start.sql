-- Production's starting data: places, teams, this year's fixed holidays, and you.
-- Run once in Neon's SQL Editor (database atrium) after migrations. Safe to run again.
begin;

insert into locations (name) values ('Hyderabad'), ('Bengaluru'), ('Pune'), ('Remote')
on conflict (name) do nothing;

insert into departments (name) values
  ('Leadership'), ('Engineering'), ('Design'), ('Product'), ('People'), ('IT'), ('Finance'), ('Sales')
on conflict (name) do nothing;

-- No password: you sign in with Google, which links this row by email on the first sign-in.
insert into users (email, name, status)
values ('chaitanya.nk2002@gmail.com', 'Chaitanya', 'active')
on conflict (email) do nothing;

insert into employees (user_id, emp_code, title, department_id, location_id, join_date)
select u.id, 'ATR001', 'Founder & CEO', d.id, l.id, date '2026-12-17'
from users u, departments d, locations l
where u.email = 'chaitanya.nk2002@gmail.com' and d.name = 'Engineering' and l.name = 'Hyderabad'
  and not exists (select from employees e where e.user_id = u.id);

update departments set head_id = (select id from employees where emp_code = 'ATR001')
where name in ('Leadership', 'Engineering') and head_id is null;

-- Every role, so you can see every screen.
insert into user_roles (user_id, role_id)
select u.id, r.id from users u, roles r
where u.email = 'chaitanya.nk2002@gmail.com'
on conflict do nothing;

-- Fixed-date national holidays, every location. HR adds the moving ones (Holi, Diwali, Eid…).
insert into holidays (location_id, date, name, is_optional)
select null, h.date::date, h.name, h.is_optional
from (values
  ('2026-12-25', 'Christmas', false),
  ('2027-01-01', 'New Year''s Day', true),
  ('2027-01-26', 'Republic Day', false),
  ('2027-05-01', 'May Day', true),
  ('2027-08-15', 'Independence Day', false),
  ('2027-10-02', 'Gandhi Jayanti', false),
  ('2027-12-25', 'Christmas', false)
) as h(date, name, is_optional)
where not exists (select from holidays x where x.date = h.date::date and x.name = h.name);

commit;
