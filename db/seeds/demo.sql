-- Demo company "Lumen": 30 people across 8 departments, plus you.
-- Safe to re-run: it removes its own rows first.
\set ON_ERROR_STOP on
begin;

-- Your own login row. Locally it already exists (npm run user:create sets the password);
-- in CI this creates it so LUM031 can be attached.
insert into users (email, name, status)
values ('chaitanya.nk2002@gmail.com', 'Chaitanya', 'active')
on conflict (email) do nothing;

delete from notifications;
delete from announcements;
delete from events;
delete from surveys;
delete from kb_entries;
delete from bookings;
delete from booking_series;
delete from booking_floors;
delete from concerns;
delete from concern_code_misses;

-- 1. Clear previous demo rows. Children before parents: leave rows point at employees,
--    employees point at users, and department heads point at employees.
update departments set head_id = null;
update employees set team_id = null;
delete from teams;
delete from onboardings;
delete from policies;
delete from exit_letters;
delete from exit_contacts;
delete from exit_letter_reminders;
delete from exit_interviews;
delete from exit_hr_notes;
delete from onboarding_template_tasks where department_id is not null;
delete from tickets;
update ticket_counters set last = 0;
delete from asset_requests;
delete from assets;
delete from timesheets;
delete from projects;
delete from attendance_fixes;
delete from attendance_days;
delete from leave_requests;
delete from leave_balances where employee_id in (select id from employees where emp_code like 'LUM%');
delete from holidays;
delete from user_roles where user_id in (select user_id from employees where emp_code like 'LUM%');
delete from employees where emp_code like 'LUM%';
delete from users where email like '%@lumen.example';

-- 2. Places and teams.
insert into locations (name) values ('Hyderabad'), ('Bengaluru'), ('Pune'), ('Remote')
on conflict (name) do nothing;

insert into departments (name) values
  ('Leadership'), ('Engineering'), ('Design'), ('Product'), ('People'), ('IT'), ('Finance'), ('Sales')
on conflict (name) do nothing;

-- 3. The people. mgr = the idx of their manager.
create temp table demo_people (
  idx int, first_name text, last_name text, dept text, title text, loc text, mgr int
) on commit drop;

insert into demo_people values
  (1,  'Meera',     'Iyer',        'Leadership',  'Chief Executive Officer',  'Bengaluru', null),
  (2,  'Arjun',     'Rao',         'Engineering', 'Head of Engineering',      'Hyderabad', 1),
  (3,  'Kavya',     'Menon',       'Design',      'Head of Design',           'Bengaluru', 1),
  (4,  'Rohan',     'Desai',       'Product',     'Head of Product',          'Pune',      1),
  (5,  'Ananya',    'Sharma',      'People',      'Head of People',           'Hyderabad', 1),
  (6,  'Vikram',    'Singh',       'IT',          'IT Manager',               'Hyderabad', 1),
  (7,  'Priya',     'Nair',        'Finance',     'Finance Manager',          'Bengaluru', 1),
  (8,  'Siddharth', 'Kapoor',      'Sales',       'Head of Sales',            'Pune',      1),
  (9,  'Neha',      'Gupta',       'Engineering', 'Engineering Manager',      'Hyderabad', 2),
  (10, 'Aditya',    'Kulkarni',    'Engineering', 'Senior Engineer',          'Pune',      9),
  (11, 'Sneha',     'Reddy',       'Engineering', 'Senior Engineer',          'Hyderabad', 9),
  (12, 'Karthik',   'Subramanian', 'Engineering', 'Engineer',                 'Bengaluru', 9),
  (13, 'Ishita',    'Banerjee',    'Engineering', 'Engineer',                 'Remote',    9),
  (14, 'Rahul',     'Verma',       'Engineering', 'Engineer',                 'Hyderabad', 2),
  (15, 'Pooja',     'Joshi',       'Engineering', 'QA Engineer',              'Pune',      2),
  (16, 'Farhan',    'Sheikh',      'Engineering', 'DevOps Engineer',          'Hyderabad', 2),
  (17, 'Divya',     'Pillai',      'Design',      'Product Designer',         'Bengaluru', 3),
  (18, 'Aman',      'Malhotra',    'Design',      'Product Designer',         'Remote',    3),
  (19, 'Tanvi',     'Shah',        'Design',      'UX Researcher',            'Pune',      3),
  (20, 'Nikhil',    'Agarwal',     'Product',     'Product Manager',          'Pune',      4),
  (21, 'Ritu',      'Saxena',      'Product',     'Product Manager',          'Bengaluru', 4),
  (22, 'Deepika',   'Krishnan',    'People',      'HR Business Partner',      'Hyderabad', 5),
  (23, 'Manish',    'Pandey',      'People',      'Talent Partner',           'Remote',    5),
  (24, 'Sameer',    'Khan',        'IT',          'IT Support Engineer',      'Hyderabad', 6),
  (25, 'Lakshmi',   'Venkat',      'IT',          'Systems Administrator',    'Bengaluru', 6),
  (26, 'Gaurav',    'Mehta',       'Finance',     'Accountant',               'Bengaluru', 7),
  (27, 'Shreya',    'Das',         'Finance',     'Payroll Specialist',       'Hyderabad', 7),
  (28, 'Varun',     'Chatterjee',  'Sales',       'Account Executive',        'Pune',      8),
  (29, 'Nandini',   'Bose',        'Sales',       'Account Executive',        'Remote',    8),
  (30, 'Harsh',     'Tiwari',      'Sales',       'Sales Development Rep',    'Pune',      8);

-- 4. Logins (no password: demo people sign in through the role picker later).
insert into users (email, name, status)
select lower(first_name || '.' || last_name) || '@lumen.example', first_name || ' ' || last_name, 'active'
from demo_people;

-- 5. Job records.
insert into employees (user_id, emp_code, title, department_id, location_id, join_date)
select u.id, 'LUM' || lpad(p.idx::text, 3, '0'), p.title, d.id, l.id, date '2021-01-04' + p.idx * 37
from demo_people p
join users u on u.email = lower(p.first_name || '.' || p.last_name) || '@lumen.example'
join departments d on d.name = p.dept
join locations l on l.name = p.loc;

-- You, as a Staff Engineer reporting to the Head of Engineering.
insert into employees (user_id, emp_code, title, department_id, location_id, join_date)
select u.id, 'LUM031', 'Staff Engineer', d.id, l.id, date '2024-06-03'
from users u, departments d, locations l
where u.email = 'chaitanya.nk2002@gmail.com' and d.name = 'Engineering' and l.name = 'Hyderabad';

-- 6. Managers (set after everyone exists).
update employees e
set manager_id = m.id
from demo_people p
join employees m on m.emp_code = 'LUM' || lpad(p.mgr::text, 3, '0')
where e.emp_code = 'LUM' || lpad(p.idx::text, 3, '0');

update employees set manager_id = (select id from employees where emp_code = 'LUM002')
where emp_code = 'LUM031';

-- 7. Department heads: people 1 to 8.
update departments d
set head_id = e.id
from demo_people p
join employees e on e.emp_code = 'LUM' || lpad(p.idx::text, 3, '0')
where p.idx between 1 and 8 and d.name = p.dept;

-- Two engineers report to you, so you can test approvals.
update employees set manager_id = (select id from employees where emp_code = 'LUM031')
where emp_code in ('LUM014', 'LUM016');

-- 8. Roles: everyone is an employee; extra roles by job.
insert into user_roles (user_id, role_id)
select e.user_id, r.id from employees e, roles r
where e.emp_code like 'LUM%' and r.key = 'employee'
on conflict do nothing;

insert into user_roles (user_id, role_id)
select distinct m.user_id, r.id
from employees e join employees m on m.id = e.manager_id, roles r
where r.key = 'manager'
on conflict do nothing;

insert into user_roles (user_id, role_id)
select e.user_id, r.id
from employees e
join (values ('LUM001', 'ceo'), ('LUM005', 'hr'), ('LUM022', 'hr'), ('LUM006', 'it'),
             ('LUM024', 'it'), ('LUM025', 'it'), ('LUM007', 'finance'), ('LUM026', 'finance'),
             ('LUM027', 'finance'), ('LUM022', 'facilities'), ('LUM031', 'admin'),
             -- Who handles concerns: the Internal Committee (harassment) and the ethics officers.
             ('LUM005', 'internal_committee'), ('LUM022', 'internal_committee'),
             ('LUM009', 'internal_committee'), ('LUM007', 'ethics_officer'),
             ('LUM026', 'ethics_officer')) as x(code, role) on x.code = e.emp_code
join roles r on r.key = x.role::role_key
on conflict do nothing;

-- 8b. Teams: who works with whom. Meera and Arjun lead from above and aren't in one.
create temp table demo_teams (name text, dept text, lead text, members text[], about text) on commit drop;
insert into demo_teams values
  ('Platform', 'Engineering', 'LUM009', array['LUM009','LUM010','LUM011','LUM012','LUM013'],
   'APIs, the database and the jobs that run every night.'),
  ('Core app', 'Engineering', 'LUM031', array['LUM031','LUM014','LUM015','LUM016'],
   'The Atrium app people use every day.'),
  ('Product design', 'Design', 'LUM003', array['LUM003','LUM017','LUM018','LUM019'], null),
  ('Product', 'Product', 'LUM004', array['LUM004','LUM020','LUM021'], null),
  ('People team', 'People', 'LUM005', array['LUM005','LUM022','LUM023'], null),
  ('IT ops', 'IT', 'LUM006', array['LUM006','LUM024','LUM025'], null),
  ('Finance & payroll', 'Finance', 'LUM007', array['LUM007','LUM026','LUM027'], null),
  ('Sales', 'Sales', 'LUM008', array['LUM008','LUM028','LUM029','LUM030'], null);

insert into teams (name, department_id, description)
select t.name, d.id, t.about from demo_teams t join departments d on d.name = t.dept;

update employees e set team_id = tm.id
from demo_teams t join teams tm on tm.name = t.name
where e.emp_code = any(t.members);

update teams tm set lead_id = e.id
from demo_teams t join employees e on e.emp_code = t.lead
where tm.name = t.name;

-- 9. Holidays (fixed-date national holidays, every location).
--    Holidays that move each year (Holi, Diwali, Eid…) are added by HR yearly.
insert into holidays (location_id, date, name, is_optional) values
  (null, '2026-01-26', 'Republic Day', false),
  (null, '2026-05-01', 'May Day', true),
  (null, '2026-08-15', 'Independence Day', false),
  (null, '2026-10-02', 'Gandhi Jayanti', false),
  (null, '2026-12-25', 'Christmas', false),
  (null, '2027-01-01', 'New Year''s Day', true),
  (null, '2027-01-26', 'Republic Day', false),
  (null, '2027-05-01', 'May Day', true),
  (null, '2027-08-15', 'Independence Day', false),
  (null, '2027-10-02', 'Gandhi Jayanti', false),
  (null, '2027-12-25', 'Christmas', false);

-- 10. Leave history: everyone took 2 days of casual leave in 2026 (Mondays + Tuesdays, approved).
insert into leave_requests (employee_id, leave_type_id, start_date, end_date, days, reason,
                            status, approver_id, decided_at)
select e.id, lt.id,
       date '2026-03-02' + (substr(e.emp_code, 4)::int * 7),
       date '2026-03-02' + (substr(e.emp_code, 4)::int * 7) + 1,
       2, 'Family function', 'approved', e.manager_id,
       (date '2026-03-02' + (substr(e.emp_code, 4)::int * 7) - 3)::timestamptz
from employees e, leave_types lt
where e.emp_code like 'LUM%' and e.manager_id is not null and lt.code = 'casual';

-- Pending requests waiting for decisions.
insert into leave_requests (employee_id, leave_type_id, start_date, end_date, days, reason, approver_id)
select e.id, lt.id, x.start_date::date, x.end_date::date, x.days, x.reason, e.manager_id
from (values
  ('LUM014', 'casual', '2027-01-11', '2027-01-12', 2, 'Moving house'),
  ('LUM016', 'earned', '2027-02-15', '2027-02-19', 5, 'Trip to Goa'),
  ('LUM031', 'earned', '2027-01-25', '2027-01-29', 4, 'Family visit')
) as x(code, type, start_date, end_date, days, reason)
join employees e    on e.emp_code = x.code
join leave_types lt on lt.code = x.type;

-- Sneha is on approved leave around today, so "Out today" has someone in it.
insert into leave_requests (employee_id, leave_type_id, start_date, end_date, days, reason,
                            status, approver_id, decided_at)
select e.id, lt.id, current_date - 1, current_date + 2, 4, 'Personal', 'approved', e.manager_id, now()
from employees e, leave_types lt
where e.emp_code = 'LUM011' and lt.code = 'sick';

-- 11. Balances for 2026: the full yearly quota, minus approved days. From 2027 the daily
-- leave job credits them (npm run jobs:leave-accrual), monthly, with earned carried over.
insert into leave_balances (employee_id, leave_type_id, year, accrued, used)
select e.id, lt.id, y.year, lt.yearly_quota,
       coalesce((
         select sum(r.days) from leave_requests r
         where r.employee_id = e.id and r.leave_type_id = lt.id
           and r.status = 'approved' and extract(year from r.start_date) = y.year
       ), 0)
from employees e
cross join leave_types lt
cross join (values (2026)) as y(year)
where e.emp_code like 'LUM%';

-- 12. Moments: posts, a kudos and an announcement, with topics, tags and likes.
insert into moments (author_id, kind, body, kudos_to, kudos_value, created_at)
select a.id, v.kind::moment_kind, v.body, k.id, v.kudos_value, now() - v.ago
from (values
  ('LUM002', 'post', 'Shipped the new onboarding flow today. Thanks to everyone who tested it over the weekend! #launch',
     null, null, interval '3 hours'),
  ('LUM003', 'kudos', 'for staying late to roll back Friday''s deploy cleanly. Zero customer impact.',
     'LUM014', 'ownership', interval '5 hours'),
  ('LUM005', 'announcement', 'The office closes at 4 pm on 24 Dec for the year-end party. See you there! #yearendparty',
     null, null, interval '1 day'),
  ('LUM005', 'post', 'Team lunch on Friday at 1 pm. Reply here if you are vegetarian. #potluck',
     null, null, interval '1 day 2 hours'),
  ('LUM014', 'post', 'Anyone up for badminton after work this week? #sports',
     null, null, interval '2 days'),
  ('LUM020', 'post', 'Welcome to our two new joiners in Design. Say hi when you see them! #newjoiner',
     null, null, interval '4 days')
) as v(author, kind, body, kudos_to, kudos_value, ago)
join employees a      on a.emp_code = v.author
left join employees k on k.emp_code = v.kudos_to;

insert into moment_topics (moment_id, topic)
select m.id, x.topic
from moments m, moment_extract_topics(m.body) as x;

insert into moment_tags (moment_id, employee_id)
select m.id, e.id
from moments m
join employees e on e.emp_code in ('LUM011', 'LUM014')
where m.body like 'Shipped%';

insert into moment_likes (moment_id, employee_id)
select m.id, e.id
from moments m
join employees e on e.emp_code in ('LUM003', 'LUM007', 'LUM012', 'LUM020')
where m.body like 'Shipped%';

-- 13. Celebrations: a birthday and a work anniversary today, and someone joining tomorrow.
update employees set birth_date = (current_date - interval '32 years')::date where emp_code = 'LUM007';
update employees set birth_date = date '1990-06-18' where emp_code in ('LUM002', 'LUM014');
update employees set join_date  = (current_date - interval '3 years')::date where emp_code = 'LUM012';
update employees set join_date  = current_date + 1 where emp_code = 'LUM030';

-- 14. A few colleagues have already wished Priya today.
insert into celebration_wishes (celebrant_id, kind, year, wisher_id)
select c.id, 'birthday', extract(year from current_date)::smallint, w.id
from employees c, employees w
where c.emp_code = 'LUM007' and w.emp_code in ('LUM002', 'LUM003', 'LUM005', 'LUM011');

-- 15. A short conversation on the launch post.
insert into moment_comments (moment_id, author_id, body, created_at)
select m.id, e.id, v.body, now() - v.ago
from (values
  ('LUM009', 'Huge! The new flow cut sign-up time in half in our tests.', interval '2 hours'),
  ('LUM017', 'Loved working on the empty states for this one.', interval '1 hour')
) as v(code, body, ago)
join employees e on e.emp_code = v.code
join moments m   on m.body like 'Shipped%';

-- 16. Arjun's profile is filled in, so every card has something to show.
insert into employee_profiles (
  employee_id, preferred_name, pronouns, bio, phone, share_phone,
  chat_app, chat_handle, meeting_url, home_city, desk,
  linkedin_url, github_url, about_md, responsibilities_md, ask_me_about)
select id, 'Arjun', 'he/him',
  'Building the platform team that ships Lumen every week.',
  '+91 98765 43210', true,
  'slack', '@arjun', 'https://meet.google.com/abc-defg-hij',
  'Hyderabad, Telangana', 'Block B · 3F-21',
  'https://www.linkedin.com/in/arjun-rao-demo', 'https://github.com/arjun-rao-demo',
  E'Grew up in **Vizag**, came to Hyderabad for engineering and never left.\n\n'
  || E'Outside work:\n- ☕ Filter coffee, non-negotiable\n- 🏸 Badminton on weekday evenings\n- 🚴 Long rides on quiet weekends',
  E'**I am responsible for:**\n\n- Engineering hiring and growth\n- Platform reliability: on-call, incident reviews\n- Release quality across web and mobile',
  array['Postgres performance', 'Design systems', 'Badminton']
from employees where emp_code = 'LUM002';

-- 17. A small shared skills catalogue, and who knows what.
insert into skills (name) values
  ('System design'), ('PostgreSQL'), ('AWS'), ('Kubernetes'), ('Hiring'), ('Python'),
  ('TypeScript'), ('React'), ('Next.js'), ('Figma'), ('User research')
on conflict ((lower(name))) do nothing;

insert into employee_skills (employee_id, skill_id, level)
select e.id, k.id, x.level
from (values
  ('LUM002', 'System design', 4), ('LUM002', 'PostgreSQL', 4), ('LUM002', 'AWS', 3),
  ('LUM002', 'Kubernetes', 3),    ('LUM002', 'Hiring', 3),     ('LUM002', 'Python', 2),
  ('LUM011', 'TypeScript', 4),    ('LUM011', 'React', 4),      ('LUM011', 'Next.js', 3),
  ('LUM014', 'React', 3),         ('LUM014', 'TypeScript', 3),
  ('LUM017', 'Figma', 4),         ('LUM019', 'User research', 4)
) as x(code, skill, level)
join employees e on e.emp_code = x.code
join skills k    on lower(k.name) = lower(x.skill);

-- 18. Profile demo: kudos both ways for Arjun, and one approved leave day this week (Thursday)
insert into moments (author_id, kind, body, kudos_to, kudos_value, created_at)
select n.id, 'kudos', 'Thanks for pairing on the migration plan, it saved us a week.',
       a.id, (select key from company_values order by key limit 1), now() - interval '2 days'
from employees a join users ua on ua.id = a.user_id,
     employees n join users un on un.id = n.user_id
where ua.name = 'Arjun Rao' and un.name = 'Neha Gupta';

insert into moments (author_id, kind, body, kudos_to, kudos_value, created_at)
select a.id, 'kudos', 'Pooja caught the release blocker an hour before cut-off. Huge.',
       p.id, (select key from company_values order by key desc limit 1), now() - interval '1 day'
from employees a join users ua on ua.id = a.user_id,
     employees p join users up on up.id = p.user_id
where ua.name = 'Arjun Rao' and up.name = 'Pooja Joshi';

insert into leave_requests (employee_id, leave_type_id, start_date, end_date, days, reason,
                            status, approver_id, decided_at)
select a.id, (select id from leave_types order by name limit 1), w.d, w.d, 1, 'Personal',
       'approved', a.manager_id, now()
from employees a join users u on u.id = a.user_id,
     lateral (select current_date - extract(isodow from current_date)::int + 4 as d) w
where u.name = 'Arjun Rao';

-- 19. Attendance for the last two months: everyone clocks in on working days they weren't away.
-- Times and office/remote vary by person and day, but the same on every reseed. About one day
-- in 25 has no clock-out, so there's something to fix; Rahul has already asked about one.
insert into attendance_days (employee_id, day, clock_in, clock_out, mode)
select e.id, d::date,
       att_local_moment(d::date, time '09:00' + (abs(hashtext(e.emp_code || d::date)) % 75) * interval '1 minute'),
       case when abs(hashtext(d::date || e.emp_code)) % 25 = 0 and d::date < current_date - 1 then null
            else att_local_moment(d::date, time '18:00' + (abs(hashtext(e.emp_code || 'out' || d::date)) % 80) * interval '1 minute') end,
       case when l.name = 'Remote' or abs(hashtext(e.emp_code || 'mode' || d::date)) % 4 = 0
            then 'remote'::work_mode else 'office'::work_mode end
from employees e
join locations l on l.id = e.location_id
cross join generate_series(current_date - 62, current_date - 1, interval '1 day') d
where e.emp_code like 'LUM%' and e.status in ('active', 'notice_period')
  and d::date >= e.join_date
  and extract(isodow from d) between 1 and 5
  and not exists (select 1 from holidays h where h.date = d::date and not h.is_optional
                    and (h.location_id = e.location_id or h.location_id is null))
  and not exists (select 1 from leave_requests r where r.employee_id = e.id and r.status = 'approved'
                    and d::date between r.start_date and r.end_date);

-- Rahul forgot twice: one he has asked to fix, one still waiting for him.
update attendance_days a set clock_out = null
where a.id in (select a2.id from attendance_days a2 join employees e on e.id = a2.employee_id
               where e.emp_code = 'LUM014' and a2.day < current_date - 1
               order by a2.day desc offset 1 limit 2);

insert into attendance_fixes (employee_id, day, clock_in, clock_out, mode, reason)
select a.employee_id, a.day, a.clock_in, att_local_moment(a.day, time '18:45'), a.mode,
       'Forgot to clock out after the release call.'
from attendance_days a join employees e on e.id = a.employee_id
where e.emp_code = 'LUM014' and a.clock_out is null
order by a.day
limit 1;

-- 20. Projects. Rahul is on two that add up to 120% of his week, so the warning shows.
create temp table demo_projects (
  code text, name text, about text, client text, billable boolean, status project_status,
  health project_health, lead text, starts int, ends int
) on commit drop;
insert into demo_projects values
  ('NVA', 'Nova loyalty app', 'Loyalty app for 40 stores, with offline-first sync and in-store QR redemption.',
     'Brightwave Retail', true, 'active', 'at_risk', 'LUM009', -80, 82),
  ('ATR', 'Atrium', 'Our own employee portal: people, leave, attendance, teams and projects.',
     null, false, 'active', 'on_track', 'LUM031', -141, 40),
  ('WEB', 'Website 2027', 'New marketing site and careers pages, on the new brand.',
     null, false, 'active', 'on_track', 'LUM003', -50, 70),
  ('HLX', 'Helix data platform', 'One place for finance, sales and people numbers, replacing the monthly spreadsheets.',
     null, false, 'planning', 'on_track', 'LUM013', 12, 200),
  ('MRD', 'Meridian CRM rollout', 'Setting up and migrating Meridian Logistics to their new CRM.',
     'Meridian Logistics', true, 'on_hold', 'blocked', 'LUM004', -120, 30),
  ('PAY', 'Payroll handover', 'Moving payroll runs from the old provider to the finance team.',
     null, false, 'completed', 'on_track', 'LUM007', -300, -60);

insert into projects (code, name, description, client, billable, status, health, lead_id,
                      start_date, end_date, created_by)
select p.code, p.name, p.about, p.client, p.billable, p.status, p.health, l.id,
       current_date + p.starts, current_date + p.ends, c.id
from demo_projects p
join employees l on l.emp_code = p.lead
join employees c on c.emp_code = 'LUM002';

insert into project_members (project_id, employee_id, role, allocation, joined_on)
select p.id, e.id, m.role, m.allocation, greatest(p.start_date, current_date + m.joined)
from (values
  ('NVA', 'LUM009', 'Project lead', 40, -80), ('NVA', 'LUM010', 'Backend', 80, -80),
  ('NVA', 'LUM011', 'Backend', 60, -80),      ('NVA', 'LUM012', 'Mobile', 100, -66),
  ('NVA', 'LUM014', 'Frontend', 50, -19),     ('NVA', 'LUM015', 'QA', 40, -30),
  ('NVA', 'LUM017', 'Design', 50, -80),
  ('ATR', 'LUM031', 'Project lead', 60, -141), ('ATR', 'LUM014', 'Frontend', 70, -141),
  ('ATR', 'LUM016', 'DevOps', 50, -141),       ('ATR', 'LUM015', 'QA', 30, -100),
  ('ATR', 'LUM003', 'Design', 20, -141),
  ('WEB', 'LUM003', 'Project lead', 40, -50), ('WEB', 'LUM018', 'Design', 80, -50),
  ('WEB', 'LUM013', 'Frontend', 40, -40),     ('WEB', 'LUM021', 'Content', 30, -50),
  ('HLX', 'LUM013', 'Project lead', 30, 12),  ('HLX', 'LUM026', 'Finance data', 20, 12),
  ('HLX', 'LUM020', 'Product', 20, 12),
  ('MRD', 'LUM004', 'Project lead', 20, -120), ('MRD', 'LUM028', 'Account lead', 30, -120),
  ('MRD', 'LUM025', 'Systems', 40, -120),
  ('PAY', 'LUM007', 'Project lead', 50, -300), ('PAY', 'LUM027', 'Payroll', 60, -300),
  ('PAY', 'LUM026', 'Accounts', 40, -300),    ('PAY', 'LUM014', 'Frontend', 30, -300)
) as m(code, emp, role, allocation, joined)
join projects p on p.code = m.code
join employees e on e.emp_code = m.emp;

-- Rahul helped on Meridian before it stopped, so My projects has something under "Before".
insert into project_members (project_id, employee_id, role, allocation, joined_on, left_on)
select p.id, e.id, 'Frontend', 40, current_date - 120, current_date - 90
from projects p join employees e on e.emp_code = 'LUM014'
where p.code = 'MRD';

insert into project_milestones (project_id, name, due_date, status, done_on)
select p.id, s.name, current_date + s.due, s.status::milestone_status,
       case when s.status = 'done' then current_date + s.due end
from (values
  ('NVA', 'Discovery and store visits', -66, 'done'), ('NVA', 'Design sign-off', -30, 'done'),
  ('NVA', 'Beta in 10 stores', 26, 'in_progress'),  ('NVA', 'Launch in all 40 stores', 82, 'upcoming'),
  ('ATR', 'People and leave', -100, 'done'), ('ATR', 'Go live', -20, 'done'),
  ('ATR', 'Attendance', -2, 'done'),         ('ATR', 'Teams and projects', 26, 'in_progress'),
  ('WEB', 'Sitemap and copy', -20, 'done'), ('WEB', 'Visual design', 20, 'in_progress'),
  ('WEB', 'Go live', 70, 'upcoming'),
  ('HLX', 'Data sources agreed', 30, 'upcoming'), ('HLX', 'First pipeline', 75, 'upcoming'),
  ('HLX', 'Finance dashboards', 140, 'upcoming'), ('HLX', 'Spreadsheets retired', 200, 'upcoming'),
  ('MRD', 'Data audit', -90, 'done'), ('MRD', 'Migration', -10, 'in_progress'),
  ('MRD', 'Training', 30, 'upcoming'),
  ('PAY', 'Parallel run', -120, 'done'), ('PAY', 'First solo run', -60, 'done')
) as s(code, name, due, status)
join projects p on p.code = s.code;

-- 21. Timesheets. Four weeks back everyone's weeks are approved; last week Neha's team has
-- submitted (Ishita hasn't), Rahul is waiting on Chaitanya, and this week is a draft so far.
do $$
declare
  v_this date := date_trunc('week', current_date)::date;
  v_emp  record;
  v_week date;
  v_day  record;
  v_ts   uuid;
  v_left numeric;
  v_share numeric;
  v_status timesheet_status;
  v_scale numeric;
  v_p record;
  v_mtg uuid := (select id from time_buckets where code = 'MTG');
  v_adm uuid := (select id from time_buckets where code = 'ADM');
  v_decider uuid;
begin
  for v_emp in
    select e.id, e.emp_code, e.manager_id from employees e
    where e.status in ('active', 'notice_period') and e.archived_at is null
  loop
    for v_week in select generate_series(v_this - 28, v_this, interval '7 days')::date loop
      v_status := case
        when v_week = v_this then 'draft'
        when v_week = v_this - 7 and v_emp.emp_code = 'LUM013' then 'draft'
        when v_week = v_this - 7 and v_emp.emp_code in ('LUM010', 'LUM011', 'LUM012', 'LUM014') then 'submitted'
        when v_week = v_this - 7 then null
        else 'approved' end;
      continue when v_status is null;
      continue when v_week = v_this and v_emp.emp_code not in ('LUM014', 'LUM010', 'LUM012');
      v_decider := case when v_status = 'approved' then v_emp.manager_id end;
      insert into timesheets (employee_id, week_start, status, submitted_at, decided_at, decided_by)
      values (v_emp.id, v_week, v_status,
              case when v_status in ('submitted', 'approved') then v_week + 5 end,
              case when v_status = 'approved' then v_week + 8 end, v_decider)
      returning id into v_ts;

      select greatest(100, coalesce(sum(m.allocation), 0)) into v_scale
      from project_members m join projects p on p.id = m.project_id
      where m.employee_id = v_emp.id and m.left_on is null and p.status in ('planning', 'active')
        and m.joined_on <= v_week;

      for v_day in select w.day from ts_week_days(v_emp.id, v_week) w
                   where w.kind = 'work' and w.day < current_date
                     and not (v_emp.emp_code = 'LUM013' and v_week = v_this - 7 and w.day > v_week + 2) loop
        v_left := 8;
        for v_p in select m.project_id, m.allocation from project_members m join projects p on p.id = m.project_id
                   where m.employee_id = v_emp.id and m.left_on is null and p.status in ('planning', 'active')
                     and m.joined_on <= v_week loop
          v_share := round(7 * v_p.allocation / v_scale * 2) / 2;
          if v_emp.emp_code = 'LUM011' and v_week = v_this - 7 and v_day.day = v_week + 2 then
            v_share := v_share - 2;
          end if;
          if v_share > 0 then
            insert into timesheet_entries (timesheet_id, project_id, day, hours) values (v_ts, v_p.project_id, v_day.day, v_share);
            v_left := v_left - v_share;
          end if;
        end loop;
        if v_emp.emp_code = 'LUM011' and v_week = v_this - 7 and v_day.day = v_week + 2 then
          v_left := v_left - 2;
        end if;
        if v_left >= 1 then
          insert into timesheet_entries (timesheet_id, bucket_id, day, hours) values (v_ts, v_mtg, v_day.day, 1);
          v_left := v_left - 1;
        end if;
        if v_left > 0 then
          insert into timesheet_entries (timesheet_id, bucket_id, day, hours) values (v_ts, v_adm, v_day.day, v_left);
        end if;
      end loop;
    end loop;
  end loop;
end;
$$;

-- 22. Assets. Everyone has a laptop; office people have an access card; leaders and sales have
-- phones; engineers have a monitor and sales a headset. A few laptops wait in stock, one is in
-- repair, an old one is retired and a lost card is on record. Rahul's MacBook has been to repair.
create function pg_temp.demo_asset(
  p_tag text, p_kind asset_kind, p_name text, p_specs text, p_loc text, p_holder text,
  p_purchased date, p_cost numeric, p_years int, p_handed text, p_status asset_status
) returns uuid language plpgsql as $f$
declare
  v_id     uuid;
  v_holder uuid := (select id from employees where emp_code = p_holder);
  v_it     uuid := (select id from employees where emp_code =
                      case when p_loc in ('Bengaluru', 'Remote') then 'LUM025' else 'LUM024' end);
  v_on     date;
begin
  if v_holder is not null then
    select greatest(e.join_date, p_purchased + 3) into v_on from employees e where e.id = v_holder;
    v_on := least(v_on, current_date - 1);
  end if;
  insert into assets (tag, kind, name, serial, specs, location_id, status, holder_id, assigned_on,
                      handed_with, purchased_on, cost, warranty_until, created_by, created_at)
  values (p_tag, p_kind, p_name, upper(substr(md5(p_tag || 'lumen'), 1, 12)), p_specs,
          (select id from locations where name = p_loc),
          case when v_holder is not null then 'in_use' else p_status end, v_holder, v_on,
          case when v_holder is not null then p_handed end, p_purchased, p_cost,
          case when p_years is not null then (p_purchased + make_interval(years => p_years))::date end,
          v_it, p_purchased::timestamp + interval '11 hours')
  returning id into v_id;
  insert into asset_events (asset_id, kind, happened_on, actor_id, created_at)
  values (v_id, 'added', p_purchased, v_it, p_purchased::timestamp + interval '11 hours');
  if v_holder is not null then
    insert into asset_events (asset_id, kind, employee_id, note, happened_on, actor_id, created_at)
    values (v_id, 'assigned', v_holder, case when p_handed is not null then 'With ' || lower(p_handed) end,
            v_on, v_it, v_on::timestamp + interval '10 hours');
  elsif p_status = 'in_repair' then
    insert into asset_events (asset_id, kind, note, happened_on, actor_id)
    values (v_id, 'sent_to_repair', 'Battery swelling', current_date - 9, v_it);
  elsif p_status = 'retired' then
    insert into asset_events (asset_id, kind, note, happened_on, actor_id)
    values (v_id, 'retired', 'Too slow for current work; wiped and sent for recycling', current_date - 60, v_it);
  end if;
  return v_id;
end;
$f$;

-- The helper returns each new id: keep them off the screen.
\o /dev/null

-- Laptops, one each: bought a week before the person joined, or replaced in the last few years.
select pg_temp.demo_asset(
  'LT-' || lpad(substr(e.emp_code, 4)::int::text, 3, '0'),
  'laptop',
  case when d.name in ('Engineering', 'Design') then 'MacBook Pro 14" M3'
       when d.name in ('Sales', 'People') then 'MacBook Air 13" M2'
       else 'Dell Latitude 7440' end,
  case when d.name in ('Engineering', 'Design') then '18 GB · 512 GB'
       when d.name in ('Sales', 'People') then '16 GB · 256 GB'
       else '16 GB · 512 GB · Windows 11' end,
  l.name, e.emp_code,
  greatest(e.join_date - 7, current_date - (300 + (substr(e.emp_code, 4)::int * 97) % 800)),
  case when d.name in ('Engineering', 'Design') then 189900
       when d.name in ('Sales', 'People') then 114900 else 128500 end,
  3, 'Charger, sleeve', null)
from employees e
join departments d on d.id = e.department_id
join locations l on l.id = e.location_id
where e.emp_code like 'LUM%' and e.status in ('preboarding', 'active', 'notice_period');

-- Aditya's Dell is older: its warranty ended in the summer.
update assets set purchased_on = current_date - 1240, warranty_until = current_date - 145,
                  name = 'Dell Latitude 7420', specs = '16 GB · 512 GB · Ubuntu'
where tag = 'LT-010';
update asset_events set happened_on = current_date - 1240
where kind = 'added' and asset_id = (select id from assets where tag = 'LT-010');

-- Phones, monitors, headsets, cards and keys.
select pg_temp.demo_asset(v.tag, v.kind::asset_kind, v.name, v.specs, l.name, v.holder,
                          current_date - v.age, v.cost, v.years, v.handed, v.status::asset_status)
from (values
  ('PH-001', 'phone', 'iPhone 15', '128 GB', 'LUM001', 400, 79900, 1, 'Case', null),
  ('PH-002', 'phone', 'iPhone 15', '128 GB', 'LUM002', 400, 79900, 1, 'Case', null),
  ('PH-003', 'phone', 'iPhone 14', '128 GB', 'LUM009', 700, 69900, 1, null, null),
  ('PH-005', 'phone', 'iPhone 13', '128 GB', 'LUM005', 900, 59900, 1, null, null),
  ('PH-008', 'phone', 'Pixel 8', '128 GB', 'LUM008', 380, 75999, 1, 'Case, charger', null),
  ('PH-011', 'phone', 'Pixel 8', '128 GB', 'LUM028', 380, 75999, 1, null, null),
  ('PH-012', 'phone', 'Pixel 8', '128 GB', 'LUM029', 380, 75999, 1, null, null),
  ('PH-013', 'phone', 'Pixel 8', '128 GB', 'LUM030', 200, 75999, 1, null, null),
  ('PH-020', 'phone', 'Pixel 8', '128 GB', null, 200, 75999, 1, null, 'in_stock'),
  ('AC-031', 'accessory', 'Dell U2723QE monitor', '27" 4K', 'LUM014', 1300, 52000, 3, 'USB-C cable', null),
  ('AC-032', 'accessory', 'Dell U2723QE monitor', '27" 4K', 'LUM009', 1250, 52000, 3, null, null),
  ('AC-033', 'accessory', 'Dell U2723QE monitor', '27" 4K', 'LUM010', 1250, 52000, 3, null, null),
  ('AC-034', 'accessory', 'Dell U2723QE monitor', '27" 4K', 'LUM011', 600, 52000, 3, null, null),
  ('AC-035', 'accessory', 'Dell U2723QE monitor', '27" 4K', 'LUM016', 600, 52000, 3, null, null),
  ('AC-036', 'accessory', 'Dell U2723QE monitor', '27" 4K', null, 120, 52000, 3, null, 'in_stock'),
  ('AC-044', 'accessory', 'Jabra Evolve2 40 headset', null, 'LUM011', 500, 9500, 2, null, null),
  ('AC-045', 'accessory', 'Jabra Evolve2 40 headset', null, 'LUM028', 500, 9500, 2, null, null),
  ('AC-046', 'accessory', 'Jabra Evolve2 40 headset', null, 'LUM030', 500, 9500, 2, null, null),
  ('AC-047', 'accessory', 'Jabra Evolve2 40 headset', null, null, 90, 9500, 2, null, 'in_stock'),
  ('AC-050', 'accessory', 'Anker USB-C hub', '7 ports', 'LUM014', 82, 3999, 1, null, null),
  ('KY-003', 'key', 'Server room key', 'Hyderabad, ground floor', 'LUM006', 1500, null, null, null, null),
  ('KY-007', 'key', 'Locker key 07', 'Pune, 2nd floor lockers', 'LUM028', 700, null, null, null, null),
  ('KY-008', 'key', 'Locker key 08', 'Pune, 2nd floor lockers', null, 700, null, null, null, 'in_stock')
) as v(tag, kind, name, specs, holder, age, cost, years, handed, status)
left join employees e on e.emp_code = v.holder
left join locations l on l.id = coalesce(e.location_id,
  (select id from locations where name = case when v.tag like 'KY-00%' and v.tag <> 'KY-003'
                                              then 'Pune' else 'Hyderabad' end));

-- An access card for everyone who works from an office.
select pg_temp.demo_asset('CD-' || lpad((100 + substr(e.emp_code, 4)::int)::text, 3, '0'),
                          'access_card', 'Office access card', null, l.name, e.emp_code,
                          e.join_date - 2, null, null, null, null)
from employees e
join locations l on l.id = e.location_id
where e.emp_code like 'LUM%' and l.name <> 'Remote'
  and e.status in ('preboarding', 'active', 'notice_period');

-- Stock, repair, a retired laptop and a lost card.
select pg_temp.demo_asset(v.tag, 'laptop', v.name, v.specs, v.loc, null, current_date - v.age,
                          v.cost, 3, null, v.status::asset_status)
from (values
  ('LT-040', 'MacBook Pro 14" M3', '18 GB · 512 GB', 'Hyderabad', 60, 189900, 'in_stock'),
  ('LT-041', 'MacBook Pro 14" M3', '18 GB · 512 GB', 'Hyderabad', 60, 189900, 'in_stock'),
  ('LT-042', 'MacBook Air 13" M2', '16 GB · 256 GB', 'Bengaluru', 140, 114900, 'in_stock'),
  ('LT-043', 'Dell Latitude 7440', '16 GB · 512 GB · Windows 11', 'Pune', 30, 128500, 'in_stock'),
  ('LT-044', 'MacBook Air 13" M2', '16 GB · 256 GB', 'Hyderabad', 700, 114900, 'in_repair'),
  ('LT-090', 'Lenovo ThinkPad T480', '8 GB · 256 GB', 'Hyderabad', 2100, 92000, 'retired')
) as v(tag, name, specs, loc, age, cost, status);
\o

do $$
declare
  v_card uuid;
  v_harsh uuid := (select id from employees where emp_code = 'LUM030');
  v_sameer uuid := (select id from employees where emp_code = 'LUM024');
  v_rahul uuid := (select id from employees where emp_code = 'LUM014');
  v_lt014 uuid := (select id from assets where tag = 'LT-014');
begin
  insert into assets (tag, kind, name, serial, location_id, status, purchased_on, created_by, created_at)
  values ('CD-207', 'access_card', 'Office access card', 'PUN-0207',
          (select id from locations where name = 'Pune'), 'lost', current_date - 400, v_sameer,
          now() - interval '400 days')
  returning id into v_card;
  insert into asset_events (asset_id, kind, employee_id, condition, note, happened_on, actor_id) values
    (v_card, 'added', null, null, null, current_date - 400, v_sameer),
    (v_card, 'assigned', v_harsh, null, null, current_date - 398, v_sameer),
    (v_card, 'lost', v_harsh, 'not_returned', 'Lost on the bus; switched off and replaced', current_date - 75, v_sameer);

  -- Rahul's MacBook: its keyboard was replaced under warranty, then the memory was put right.
  insert into asset_events (asset_id, kind, employee_id, note, changes, happened_on, actor_id) values
    (v_lt014, 'sent_to_repair', v_rahul, 'Keyboard keys sticking · Apple service centre, Hitech City',
     null, current_date - 114, v_sameer),
    (v_lt014, 'back_from_repair', v_rahul, 'Keyboard replaced under warranty', null, current_date - 107, v_sameer),
    (v_lt014, 'updated', null, null, '{"specs": ["16 GB · 512 GB", "18 GB · 512 GB"]}', current_date - 40,
     (select id from employees where emp_code = 'LUM025'));
  update assets set notes = 'Keyboard replaced under warranty. FileVault on; recovery key in the IT vault.'
  where id = v_lt014;
end;
$$;

-- 23. Two people are leaving: Varun (last day in 6 days; IT has already collected his phone
-- and headset) and Manish (in 3 weeks; nothing collected yet).
update employees set status = 'notice_period', last_working_day = current_date + 6,
                     exit_reason = 'resigned'
where emp_code = 'LUM028';
update employees set status = 'notice_period', last_working_day = current_date + 21,
                     exit_reason = 'resigned'
where emp_code = 'LUM023';

do $$
declare
  v_varun  uuid := (select id from employees where emp_code = 'LUM028');
  v_sameer uuid := (select id from employees where emp_code = 'LUM024');
begin
  insert into asset_events (asset_id, kind, employee_id, condition, note, happened_on, actor_id)
  select a.id, 'returned', v_varun, x.condition::asset_condition, x.note, current_date - 1, v_sameer
  from (values ('PH-011', 'damaged', 'Screen cracked; sent to the service centre'),
               ('AC-045', 'good', null)) as x(tag, condition, note)
  join assets a on a.tag = x.tag;
  update assets set status = case when tag = 'PH-011' then 'in_repair' else 'in_stock' end::asset_status,
                    holder_id = null, assigned_on = null, handed_with = null
  where tag in ('PH-011', 'AC-045');
end;
$$;

-- 24. Requests to IT: Rahul is waiting on a second monitor, got a USB-C hub, and was told no
-- to headphones; Sneha reported her headset's microphone; Divya wants a phone.
insert into asset_requests (employee_id, kind, asset_kind, asset_id, details, reason, status,
                            decided_by, decided_at, decision_note, created_at)
select e.id, x.kind::asset_request_kind, x.asset_kind::asset_kind, a.id, x.details, x.reason,
       x.status::asset_request_status, d.id,
       case when x.status in ('done', 'declined') then now() - x.decided end, x.note, now() - x.ago
from (values
  ('LUM014', 'new', 'accessory', null, 'Second monitor',
   'I''m on two projects and switch between design files and code all day.', 'waiting', null, null, null, interval '3 days'),
  ('LUM014', 'new', 'accessory', 'AC-050', 'USB-C hub', 'My monitor and keyboard need more ports.', 'done', 'LUM024', interval '79 days', null, interval '82 days'),
  ('LUM014', 'new', 'accessory', null, 'Noise-cancelling headphones', 'The office floor is loud.', 'declined', 'LUM024',
   interval '40 days', 'We give headsets for calls only. Ask your manager about a quiet room booking.', interval '42 days'),
  ('LUM011', 'problem', null, 'AC-044', 'The microphone cuts out on calls after a few minutes.', null, 'waiting', null, null, null, interval '1 day'),
  ('LUM017', 'new', 'phone', null, 'A test phone for checking designs on Android', 'We''re designing the Nova app''s Android version.', 'waiting', null, null, null, interval '5 hours')
) as x(emp, kind, asset_kind, tag, details, reason, status, decider, decided, note, ago)
join employees e on e.emp_code = x.emp
left join assets a on a.tag = x.tag
left join employees d on d.emp_code = x.decider;

-- 25. Helpdesk. IT's queue has two tickets nobody has picked up, one that's late and Rahul's
-- noisy laptop (with an internal note); Rahul also waits on Finance, has an HR letter resolved
-- and an old Facilities ticket closed. Numbers continue from earlier tickets that aren't here.
-- Eight weeks of history first, so the report has something to show: closed tickets with
-- reply and fix times and most of them rated. Numbers start low and stay below today's tickets.
update ticket_counters set last = case team when 'it' then 120 when 'hr' then 60
                                            when 'finance' then 30 else 15 end;
do $$
declare
  v_team    ticket_team;
  v_per     int;
  v_i       int;
  v_h       int;
  v_number  int;
  v_created timestamptz;
  v_reply   int;
  v_fix     int;
  v_prio    ticket_priority;
  v_cat     uuid;
  v_who     uuid;
  v_agent   uuid;
  v_id      uuid;
  v_targets ticket_priority_targets;
begin
  foreach v_team in array enum_range(null::ticket_team) loop
    v_per := case v_team when 'it' then 72 when 'hr' then 32 when 'finance' then 24 else 16 end;
    for v_i in 1..v_per loop
      v_h := ('x' || substr(md5(v_team::text || '-' || v_i), 1, 7))::bit(28)::int;
      v_created := now() - make_interval(days => 8 + (v_h % 50), hours => v_h % 9);
      v_prio := (array['normal','normal','normal','high','low','normal','urgent','high'])[1 + v_h % 8]::ticket_priority;
      select * into v_targets from ticket_priority_targets where priority = v_prio;
      -- Finance runs a little slow; everyone is late now and then.
      v_reply := greatest(5, (v_targets.reply_minutes * (case v_team when 'finance' then 0.7 else 0.47 end)
                              * (0.2 + (v_h % 100) / 45.0))::int);
      v_fix := greatest(v_reply + 20, (v_targets.fix_minutes * (case v_team when 'finance' then 0.75 else 0.555 end)
                                       * (0.2 + ((v_h / 7) % 100) / 55.0))::int);
      select id into v_cat from ticket_categories where team = v_team
        order by (case when key = 'other' then 99 else sort end) * 7 % (2 + (v_h / 3) % 5), sort limit 1;
      select e.id into v_who from employees e where e.emp_code like 'LUM%' and e.status in ('active', 'notice_period')
        order by abs(hashtext(e.emp_code || v_h)) limit 1;
      select (p->>'id')::uuid into v_agent from jsonb_array_elements(helpdesk_team_people(v_team)) p
        order by abs(hashtext((p->>'id') || v_h)) limit 1;
      update ticket_counters set last = last + 1 where team = v_team returning last into v_number;
      insert into tickets (team, number, category_id, requester_id, assignee_id, subject, priority, status,
                           first_replied_at, resolved_at, closed_at, fixed_late, rating, rated_at,
                           created_at, updated_at)
      values (v_team, v_number, v_cat, v_who, v_agent, 'Earlier request', v_prio, 'closed',
              v_created + make_interval(mins => v_reply), v_created + make_interval(mins => v_fix),
              v_created + make_interval(mins => v_fix, days => 7), v_fix > v_targets.fix_minutes,
              case when v_h % 4 <> 0 then least(5, 3 + (v_h / 11) % 3 + (case when v_fix <= v_targets.fix_minutes then 0 else -1 end)) end,
              case when v_h % 4 <> 0 then v_created + make_interval(mins => v_fix + 60) end,
              v_created, v_created + make_interval(mins => v_fix))
      returning id into v_id;
      insert into ticket_messages (ticket_id, author_id, kind, body, created_at)
      values (v_id, v_who, 'reply', 'An earlier request, kept for the report.', v_created);
    end loop;
  end loop;
end;
$$;

update ticket_counters set last = case team when 'it' then 209 when 'hr' then 103
                                            when 'finance' then 60 else 32 end;

create function pg_temp.demo_ticket(
  p_team ticket_team, p_category text, p_from text, p_to text, p_subject text,
  p_priority ticket_priority, p_status ticket_status, p_ago interval, p_asset text,
  p_thread jsonb
) returns uuid language plpgsql as $f$
declare
  v_id     uuid;
  v_number int;
  v_from   uuid := (select id from employees where emp_code = p_from);
  v_to     uuid := (select id from employees where emp_code = p_to);
  v_msg    jsonb;
  v_first  timestamptz;
  v_last   timestamptz := now() - p_ago;
begin
  update ticket_counters set last = last + 1 where team = p_team returning last into v_number;
  insert into tickets (team, number, category_id, requester_id, assignee_id, subject, priority, status,
                       asset_id, created_at, updated_at, resolved_at, closed_at)
  values (p_team, v_number, (select id from ticket_categories where team = p_team and key = p_category),
          v_from, v_to, p_subject, p_priority, p_status,
          (select id from assets where tag = p_asset), now() - p_ago, now() - p_ago,
          case when p_status = 'resolved' then now() - interval '1 day' end,
          case when p_status = 'closed' then now() - p_ago + interval '3 days' end)
  returning id into v_id;
  insert into ticket_events (ticket_id, actor_id, kind, details, created_at)
  values (v_id, v_from, 'created', jsonb_build_object('priority', p_priority), now() - p_ago);
  if v_to is not null then
    insert into ticket_events (ticket_id, actor_id, kind, created_at)
    values (v_id, v_to, 'picked_up', now() - p_ago + interval '50 minutes');
  end if;
  -- p_thread: [{ "by": "from" | "to", "kind": "reply" | "note", "after": "minutes after opening", "body": "…" }]
  for v_msg in select * from jsonb_array_elements(p_thread) loop
    insert into ticket_messages (ticket_id, author_id, kind, body, created_at)
    values (v_id, case when v_msg->>'by' = 'to' then v_to else v_from end,
            coalesce(v_msg->>'kind', 'reply')::ticket_message_kind, v_msg->>'body',
            now() - p_ago + make_interval(mins => (v_msg->>'after')::int));
    if v_msg->>'by' = 'to' and coalesce(v_msg->>'kind', 'reply') = 'reply' and v_first is null then
      v_first := now() - p_ago + make_interval(mins => (v_msg->>'after')::int);
    end if;
    v_last := greatest(v_last, now() - p_ago + make_interval(mins => (v_msg->>'after')::int));
  end loop;
  update tickets set first_replied_at = v_first, updated_at = v_last where id = v_id;
  return v_id;
end;
$f$;

\o /dev/null
select pg_temp.demo_ticket(x.team::ticket_team, x.cat, x.who, x.agent, x.subject, x.priority::ticket_priority,
                           x.status::ticket_status, x.ago::interval, x.asset, x.thread::jsonb)
from (values
  ('it', 'access', 'LUM020', 'LUM024', 'Password reset link loops back to the sign-in page', 'urgent', 'resolved', '4 days', null,
   '[{"by":"from","after":0,"body":"Every time I click the reset link it takes me back to sign in, and I can''t get into anything."},
     {"by":"to","after":20,"body":"Your old session was stuck. I''ve cleared it: try the link again now."},
     {"by":"from","after":35,"body":"That worked, thank you!"}]'),
  ('facilities', 'electrical', 'LUM014', 'LUM022', 'AC too cold near desk H-14', 'normal', 'closed', '20 days', null,
   '[{"by":"from","after":0,"body":"The AC vent above H-14 blows straight down and it''s freezing by the afternoon."},
     {"by":"to","after":90,"body":"The vent has been turned towards the window. Tell me if it''s still too cold."}]'),
  ('hr', 'letters', 'LUM014', 'LUM022', 'Address proof letter for my passport', 'normal', 'resolved', '3 days', null,
   '[{"by":"from","after":0,"body":"I need a letter confirming my address and employment for my passport application."},
     {"by":"to","after":200,"body":"Here''s the letter on company letterhead, signed. Let me know if the passport office needs anything else."}]'),
  ('finance', 'reimbursements', 'LUM014', 'LUM026', 'Reimbursement for the JSConf India ticket', 'normal', 'waiting', '2 days', null,
   '[{"by":"from","after":0,"body":"I paid ₹8,500 for the JSConf India ticket. Neha approved it as learning budget."},
     {"by":"to","after":2700,"body":"Thanks Rahul. Could you attach the invoice from the organisers? The payment screenshot isn''t enough for our records."}]'),
  ('it', 'other', 'LUM016', 'LUM006', 'Need a Docker Desktop licence', 'normal', 'in_progress', '2 days', null,
   '[{"by":"from","after":0,"body":"Docker Desktop needs a paid licence for companies our size. Can we get one for me?"},
     {"by":"to","after":60,"body":"Asked finance for the purchase; I''ll add you to our Docker org once it''s through."}]'),
  ('it', 'hardware', 'LUM022', 'LUM006', 'Printer on the 2nd floor keeps jamming', 'low', 'in_progress', '2 days', null,
   '[{"by":"from","after":0,"body":"The printer near the HR room jams on almost every double-sided job."},
     {"by":"to","after":120,"body":"Ordered a new roller kit; it arrives on Monday."}]'),
  ('it', 'hardware', 'LUM014', 'LUM024', 'Laptop fan very loud during builds', 'normal', 'in_progress', '3 days', 'LT-014',
   '[{"by":"from","after":0,"body":"My MacBook''s fan runs at full speed whenever I run the test suite, and the laptop gets very hot. It started after the last macOS update."},
     {"by":"to","after":53,"body":"Thanks Rahul. Could you run a build with Activity Monitor open and send me the CPU and fan numbers while it runs?"},
     {"by":"from","after":330,"body":"Here you go: fan at about 6,800 rpm during the build."},
     {"by":"to","kind":"note","after":1400,"body":"High fan speed at moderate CPU: dust or a failing fan. LT-014 had its keyboard replaced in September; check whether the service centre reseated the fan."},
     {"by":"to","after":4200,"body":"Looks like a hardware fault. Can you bring it to the IT desk on Monday? I''ll give you a loaner (LT-040) while it''s at the service centre."}]'),
  ('it', 'email', 'LUM007', 'LUM024', 'Outlook calendar won''t sync on my phone', 'normal', 'waiting', '1 day', null,
   '[{"by":"from","after":0,"body":"Meetings I accept on my laptop never show up on my phone''s calendar."},
     {"by":"to","after":45,"body":"Which phone and which mail app are you using? A screenshot of the account settings would help."}]'),
  ('it', 'access', 'LUM012', 'LUM025', 'GitHub org invite expired', 'high', 'in_progress', '6 hours', null,
   '[{"by":"from","after":0,"body":"The invite to the Lumen GitHub org expired before I could accept it."}]'),
  ('it', 'access', 'LUM018', null, 'Access to the Nova Figma team', 'normal', 'open', '2 hours', null,
   '[{"by":"from","after":0,"body":"I''ve joined the Nova project and need edit access to its Figma team."}]'),
  ('it', 'network', 'LUM013', null, 'VPN drops every few minutes from home', 'high', 'open', '40 minutes', null,
   '[{"by":"from","after":0,"body":"Since Monday the VPN disconnects every 5–10 minutes on my home Wi-Fi. Office Wi-Fi is fine."}]')
) as x(team, cat, who, agent, subject, priority, status, ago, asset, thread);
\o

-- Nikhil rated the password fix; Rahul rated the AC.
update tickets set rating = 5, rated_at = now() - interval '3 days', rating_comment = 'Sorted in twenty minutes!'
where subject like 'Password reset link%';
update tickets set rating = 4, rated_at = now() - interval '16 days' where subject = 'AC too cold near desk H-14';


-- 26. Onboarding. Department extras on top of the company checklist, then six joiners:
-- Riya starts in 10 days and is nearly ready (her documents and laptop still to come); Arnav starts
-- tomorrow with late tasks and no buddy; Zoya hasn't accepted her invite yet; Kabir (your
-- report, with Rahul as buddy) and Meghna are in their first month; Ira is done.
insert into onboarding_template_tasks (department_id, title, hint, owner, due_days, joiner_sees, link)
select d.id, x.title, x.hint, x.owner::onboarding_owner, x.due, x.sees, null
from (values
  ('Engineering', 'GitHub, AWS and staging access', 'The lumen GitHub org and their team''s AWS account', 'it', -2, false),
  ('Engineering', 'Add them to their first project', 'Something small to start on', 'manager', 1, false),
  ('Engineering', 'Pair on a first small change', 'Set up the repo together and ship something tiny', 'buddy', 2, true),
  ('Engineering', 'Ship your first pull request', 'Your buddy will review it', 'joiner', 9, true),
  ('Sales', 'CRM and sales tools', 'HubSpot seat and the shared sales drive', 'it', -2, false),
  ('Sales', 'Two customer calls to shadow', 'Pick friendly accounts', 'manager', 2, true),
  ('Sales', 'Run your first demo', 'With your manager on the call', 'joiner', 13, true),
  ('Design', 'Figma seat', 'Add them to the Lumen design team', 'it', -2, false),
  ('Design', 'Walk through the design system', 'Tokens, components and where the files live', 'buddy', 2, true),
  ('Finance', 'Accounting software access', 'Tally and the finance shared drive', 'it', -2, false),
  ('Product', 'Jira and analytics access', 'Their team''s boards and the product dashboards', 'it', -2, false)
) as x(dept, title, hint, owner, due, sees)
join departments d on d.name = x.dept;

create temp table demo_joiners (
  code text, first_name text, last_name text, dept text, title text, loc text, mgr text,
  team text, starts int, accepted boolean, hr text, buddy text, done text[], open text[]
) on commit drop;
insert into demo_joiners values
  ('LUM032', 'Riya', 'Kapoor', 'Engineering', 'Frontend Engineer', 'Hyderabad', 'LUM009', 'Platform', 10, true,
   'LUM022', 'LUM012', array['Send the offer letter and contract', 'Fill in your personal details',
   'Add your bank details for payroll', 'Pick your welcome kit', 'Pick a buddy', 'Write the first-week plan', 'Email and Slack accounts'], null),
  ('LUM033', 'Arnav', 'Mehta', 'Sales', 'Account Executive', 'Pune', 'LUM008', 'Sales', 1, true,
   'LUM005', null, array['Send the offer letter and contract', 'Fill in your personal details',
   'Pick your welcome kit', 'Write the first-week plan', 'CRM and sales tools', 'Email and Slack accounts'], null),
  ('LUM034', 'Zoya', 'Khan', 'Design', 'Product Designer', 'Bengaluru', 'LUM003', 'Product design', 24, false,
   'LUM005', null, array['Send the offer letter and contract'], null),
  ('LUM035', 'Kabir', 'Sethi', 'Engineering', 'Engineer', 'Hyderabad', 'LUM031', 'Core app', -12, true,
   'LUM022', 'LUM014', null, array['Pair on a first small change', 'Ship your first pull request', '30-day check-in']),
  ('LUM036', 'Meghna', 'Rao', 'Finance', 'Accountant', 'Bengaluru', 'LUM007', 'Finance & payroll', -20, true,
   'LUM005', 'LUM026', null, array['30-day check-in']),
  ('LUM037', 'Ira', 'Joshi', 'Product', 'Product Analyst', 'Pune', 'LUM004', 'Product', -45, true,
   'LUM022', 'LUM021', null, array[]::text[]);

insert into users (email, name, status)
select lower(first_name || '.' || last_name) || '@lumen.example', first_name || ' ' || last_name,
       case when accepted then 'active' else 'invited' end::user_status
from demo_joiners;

insert into employees (user_id, emp_code, title, department_id, location_id, manager_id, team_id, join_date)
select u.id, j.code, j.title, d.id, l.id, m.id, tm.id, current_date + j.starts
from demo_joiners j
join users u on u.email = lower(j.first_name || '.' || j.last_name) || '@lumen.example'
join departments d on d.name = j.dept
join locations l on l.name = j.loc
join employees m on m.emp_code = j.mgr
join teams tm on tm.name = j.team;

insert into user_roles (user_id, role_id)
select e.user_id, r.id from demo_joiners j join employees e on e.emp_code = j.code, roles r
where r.key = 'employee'
on conflict do nothing;

-- Checklists from the templates, then the buddy and the ticks. Each task is ticked by whoever
-- owns it, the day before it was due (or a few days after the start, if that's still ahead).
do $$
declare
  j      demo_joiners;
  v_emp  employees;
  v_id   uuid;
begin
  for j in select * from demo_joiners loop
    select * into v_emp from employees where emp_code = j.code;
    v_id := onboarding_start(v_emp.id, (select id from employees where emp_code = j.hr));
    update onboardings set buddy_id = (select id from employees where emp_code = j.buddy),
                           created_at = (v_emp.join_date - 21)::timestamp + interval '10 hours'
    where id = v_id;
    update onboarding_tasks t
    set done_at = least(now() - interval '2 hours', (t.due_date - 1)::timestamp + interval '15 hours'),
        done_by = case t.owner
          when 'hr' then (select id from employees where emp_code = j.hr)
          when 'it' then (select id from employees where emp_code =
                            case when j.loc in ('Bengaluru', 'Remote') then 'LUM025' else 'LUM024' end)
          when 'manager' then v_emp.manager_id
          when 'buddy' then (select id from employees where emp_code = j.buddy)
          else v_emp.id end
    where t.onboarding_id = v_id
      and (t.title = any(j.done) or (j.done is null and not t.title = any(j.open)));
  end loop;
end;
$$;

-- What the joiners sent before day 1. Bank numbers here are stand-ins, not encrypted with your
-- key, so "Show" can't read them; a number saved in the app can be.
insert into employee_personal (employee_id, address, emergency_name, emergency_relation, emergency_phone)
select e.id, x.address, x.ename, x.rel, x.ephone
from (values
  ('LUM032', 'Flat 402, Aparna Towers, Kondapur, Hyderabad 500084', 'Anil Kapoor', 'Father', '+91 98480 11223'),
  ('LUM033', '12 Baner Road, Pune 411045', 'Sunita Mehta', 'Mother', '+91 98220 33445'),
  ('LUM035', '7-1-45 Ameerpet, Hyderabad 500016', 'Farah Sethi', 'Sister', '+91 99490 55667'),
  ('LUM036', '22 4th Cross, Indiranagar, Bengaluru 560038', 'Ravi Rao', 'Husband', '+91 98450 77889'),
  ('LUM037', '5 Aundh, Pune 411007', 'Meena Joshi', 'Mother', '+91 98230 99001')
) as x(code, address, ename, rel, ephone)
join employees e on e.emp_code = x.code;

insert into employee_profiles (employee_id, phone)
select e.id, x.phone
from (values ('LUM032', '+91 90000 32032'), ('LUM033', '+91 90000 33033'), ('LUM035', '+91 90000 35035'),
             ('LUM036', '+91 90000 36036'), ('LUM037', '+91 90000 37037')) as x(code, phone)
join employees e on e.emp_code = x.code
on conflict (employee_id) do update set phone = excluded.phone;

update employees e set birth_date = x.born::date
from (values ('LUM032', '1999-08-14'), ('LUM033', '1997-03-02'), ('LUM035', '1998-11-20'),
             ('LUM036', '1995-06-09'), ('LUM037', '1996-01-27')) as x(code, born)
where e.emp_code = x.code;

insert into employee_bank_accounts (employee_id, holder_name, account_cipher, account_last4, ifsc, bank_name)
select e.id, u.name, 'v1:ZGVtbw==', x.last4, x.ifsc, x.bank
from (values ('LUM032', '4821', 'HDFC0001234', 'HDFC Bank'), ('LUM035', '1190', 'ICIC0000456', 'ICICI Bank'),
             ('LUM036', '7305', 'SBIN0004321', 'State Bank of India'), ('LUM037', '6618', 'UTIB0000789', 'Axis Bank')
) as x(code, last4, ifsc, bank)
join employees e on e.emp_code = x.code
join users u on u.id = e.user_id;

-- Riya picked a MacBook Pro with a monitor and a headset (IT gets a task for each); Arnav a Dell.
do $$
declare
  j record;
begin
  for j in select e.user_id, o.id as onb, x.laptop, x.tshirt, x.extras
           from (values ('LUM032', 'macbook_pro_14', 'm', array['monitor', 'headset']),
                        ('LUM033', 'dell_latitude', 'l', array[]::text[])) as x(code, laptop, tshirt, extras)
           join employees e on e.emp_code = x.code
           join onboardings o on o.employee_id = e.id loop
    perform onboarding_save_kit(j.user_id, j.onb, j.laptop, j.tshirt, 'us', j.extras, null, current_date);
  end loop;
end;
$$;

-- Neha's first-week plan for Riya, and Siddharth's for Arnav.
insert into onboarding_plan_days (onboarding_id, day, title, details, updated_by)
select o.id, x.day, x.title, x.details, e.manager_id
from (values
  ('LUM032', 1, 'Welcome, laptop and team lunch', 'Deepika meets you at reception at 10:00. Laptop set-up with IT, then lunch with the Platform team.'),
  ('LUM032', 2, 'How Atrium is built', 'Karthik walks you through the repo, the database and how we ship.'),
  ('LUM032', 3, 'Your first small change', 'Pair with Karthik on a small fix in the Nova app.'),
  ('LUM032', 4, 'Meet the product side', 'Coffee with Nikhil (Product) and Divya (Design).'),
  ('LUM032', 5, 'Week one check-in', '30 minutes with Neha: how the week went, and what''s next.'),
  ('LUM033', 1, 'Welcome and CRM set-up', null),
  ('LUM033', 2, 'Shadow two customer calls', 'With Nandini; listen first, questions after.')
) as x(code, day, title, details)
join employees e on e.emp_code = x.code
join onboardings o on o.employee_id = e.id;

-- Neha booked a team lunch for Riya's first day.
insert into onboarding_tasks (onboarding_id, title, hint, owner, due_date, joiner_sees, added_by, one_off)
select o.id, 'Team lunch on day one', 'A table for six near the office', 'manager', o.start_date, true,
       (select id from employees where emp_code = 'LUM009'), true
from onboardings o join employees e on e.id = o.employee_id where e.emp_code = 'LUM032';

-- Kabir and Meghna already have their laptops; their access cards came on day one.
update assets a
set status = 'in_use', holder_id = e.id, assigned_on = e.join_date - 2, handed_with = 'Charger'
from employees e
where (a.tag, e.emp_code) in (('LT-041', 'LUM035'), ('LT-042', 'LUM036'));
insert into asset_events (asset_id, kind, employee_id, note, happened_on, actor_id)
select a.id, 'assigned', a.holder_id, 'With charger', a.assigned_on,
       (select id from employees where emp_code = case when a.tag = 'LT-042' then 'LUM025' else 'LUM024' end)
from assets a where a.tag in ('LT-041', 'LT-042');

-- 27. Documents. Rahul has a full file except an address proof; a few others have some. The
-- files themselves are stand-ins (nothing in storage), so opening one doesn't work locally.
create temp table demo_docs (code text, by_code text, category text, title text, required text,
                             file_name text, kb int, source text, days_ago int) on commit drop;
insert into demo_docs values
  ('LUM014', 'LUM014', 'id', 'PAN card', 'PAN card', 'pan.pdf', 410, 'self', 1760),
  ('LUM014', 'LUM014', 'id', 'Aadhaar (front and back)', 'Aadhaar', 'aadhaar.jpg', 1230, 'self', 1760),
  ('LUM014', 'LUM014', 'contract', 'Employment contract (signed)', 'Signed contract', 'contract.pdf', 820, 'self', 1760),
  ('LUM014', 'LUM005', 'contract', 'Offer letter', null, 'offer-letter.pdf', 210, 'hr', 1773),
  ('LUM014', 'LUM005', 'contract', 'Appraisal letter 2025', null, 'appraisal-2025.pdf', 300, 'hr', 636),
  ('LUM014', 'LUM014', 'education', 'B.Tech degree certificate', 'Highest degree', 'btech.pdf', 2150, 'self', 1758),
  ('LUM014', 'LUM014', 'education', 'Relieving letter, Infosys', null, 'relieving-infosys.pdf', 310, 'self', 1758),
  ('LUM014', 'LUM026', 'payroll', 'Form 16, FY 2025–26', null, 'form16-2025-26.pdf', 520, 'hr', 198),
  ('LUM012', 'LUM012', 'id', 'PAN card', 'PAN card', 'pan.pdf', 380, 'self', 900),
  ('LUM012', 'LUM012', 'contract', 'Signed contract', 'Signed contract', 'contract.pdf', 760, 'self', 900),
  ('LUM031', 'LUM005', 'contract', 'Offer letter', null, 'offer-letter.pdf', 200, 'hr', 400),
  ('LUM031', 'LUM026', 'payroll', 'Form 16, FY 2025–26', null, 'form16-2025-26.pdf', 510, 'hr', 198);

do $$
declare
  d demo_docs;
  v_emp uuid;
  v_by uuid;
  v_upload uuid;
begin
  for d in select * from demo_docs loop
    select id into v_emp from employees where emp_code = d.code;
    select id into v_by from employees where emp_code = d.by_code;
    insert into uploads (owner_id, storage_key, content_type, status, created_at)
    values (v_by, 'documents/demo-' || gen_random_uuid() || '.' || split_part(d.file_name, '.', 2),
            case when d.file_name like '%.jpg' then 'image/jpeg' else 'application/pdf' end,
            'attached', now() - make_interval(days => d.days_ago))
    returning id into v_upload;
    insert into employee_documents (employee_id, category, title, required_type_id, upload_id,
                                    file_name, size_bytes, source, added_by, created_at)
    values (v_emp, d.category::document_category, d.title,
            (select id from required_document_types where title = d.required), v_upload,
            d.file_name, d.kb * 1024, d.source::document_source, v_by,
            now() - make_interval(days => d.days_ago));
    insert into employee_document_events (employee_id, kind, title, actor_id, created_at)
    values (v_emp, 'added', d.title, v_by, now() - make_interval(days => d.days_ago));
  end loop;
end;
$$;

-- 28. Policies. Code of conduct just got version 3 and asks everyone again; IT and data
-- security got version 2. About two in three have confirmed each. Rahul still has both to do.
-- The PDFs are stand-ins (nothing in storage).
create temp table demo_policies (title text, category text, needs_ack boolean, versions int,
                                 asks text, changes text, days_ago int, confirm_in int, share int)
  on commit drop;
insert into demo_policies values
  ('Code of conduct', 'people', true, 3, '1,2,3', 'New section on using AI tools. Gifts from vendors: limit raised to ₹2,000. Clearer steps for reporting a concern.', 9, 12, 65),
  ('IT and data security', 'it', true, 2, '1,2', 'Passwords now need a manager like Bitwarden. Lost laptops are reported to IT within an hour.', 11, 2, 85),
  ('Prevention of sexual harassment (POSH)', 'people', true, 1, '1', null, 640, null, 100),
  ('Leave policy', 'people', true, 4, '1,4', 'Carry-forward of earned leave raised to 15 days.', 362, null, 100),
  ('Work from home', 'people', true, 2, '1,2', 'Two office days a week for Hyderabad and Bengaluru.', 500, null, 98),
  ('Travel and expenses', 'finance', false, 1, '1', null, 690, null, 0),
  ('Holiday list 2027', 'people', false, 1, '1', null, 28, null, 0);

do $$
declare
  p demo_policies;
  v_id uuid;
  v_hr uuid := (select id from employees where emp_code = 'LUM005');
  v_up uuid;
  v int;
begin
  for p in select * from demo_policies loop
    insert into policies (title, category, needs_ack, created_by, created_at)
    values (p.title, p.category::policy_category, p.needs_ack, v_hr,
            now() - make_interval(days => p.days_ago + 400))
    returning id into v_id;
    for v in 1 .. p.versions loop
      insert into uploads (owner_id, storage_key, content_type, status)
      values (v_hr, 'policies/demo-' || gen_random_uuid() || '.pdf', 'application/pdf', 'attached')
      returning id into v_up;
      insert into policy_versions (policy_id, version, upload_id, file_name, size_bytes, changes,
                                   asks_again, confirm_by, published_by, published_at)
      values (v_id, v, v_up,
              lower(replace(replace(p.title, ' ', '-'), '(', '')) || '-v' || v || '.pdf',
              180000 + v * 20000,
              case when v = p.versions and v > 1 then p.changes end,
              v::text = any(string_to_array(p.asks, ',')),
              case when v = p.versions and p.confirm_in is not null then current_date + p.confirm_in end,
              v_hr,
              now() - make_interval(days => p.days_ago + (p.versions - v) * 300));
    end loop;
    if p.needs_ack then
      -- Everyone confirmed the earlier versions that asked; a share confirmed the newest.
      insert into policy_acks (policy_id, employee_id, version, acked_at)
      select v_id, e.id, x.version, x.published_at + interval '2 days'
      from employees e
      cross join lateral (select pv.version, pv.published_at from policy_versions pv
                          where pv.policy_id = v_id and pv.asks_again
                            and (pv.version < policies_required_version(v_id)
                                 or ('x' || substr(md5(e.emp_code || p.title), 1, 4))::bit(16)::int % 100 < p.share)
                          ) x
      where e.status <> 'exited' and e.join_date < current_date - 30
        and not (e.emp_code = 'LUM014' and x.version = policies_required_version(v_id)
                 and p.title in ('Code of conduct', 'IT and data security'));
      update policy_acks a set acked_at = least(a.acked_at, now() - interval '1 hour') where a.policy_id = v_id;
    end if;
  end loop;
  -- Joiners' "confirm the policies" to-dos follow what they have confirmed.
  perform policies_sync_onboarding(o.employee_id, v_hr)
  from onboardings o;
end;
$$;

-- 29. Leaving letters. Ananya signs by default. Varun (last day 4 Jan) gave a personal email and
-- HR has approved his relieving letter; Manish (19 Jan) hasn't been asked yet.
update exit_letter_settings set signatory_id = (select id from employees where emp_code = 'LUM005');
insert into exit_contacts (employee_id, personal_email, updated_by)
select e.id, 'varun.chatterjee88@gmail.com', e.id
from employees e join users u on u.id = e.user_id
where u.email = 'varun.chatterjee@lumen.example';
insert into exit_letters (employee_id, kind, approved_heading, approved_body, approved_signatory,
                          approved_by, approved_at)
select e.id, 'relieving', t.heading, t.body, h.id, h.id, now() - interval '1 day'
from employees e
join users u on u.id = e.user_id
cross join exit_letter_templates t
cross join (select id from employees where emp_code = 'LUM005') h
where u.email = 'varun.chatterjee@lumen.example' and t.kind = 'relieving';

-- 30. People who left in the last two years, so exit insights have something to say: 14 in the
-- last 12 months (11 answered the interview, 6 were regretted), and 3 the year before. They're
-- archived accounts: status exited, sign-in disabled.
create temp table demo_leavers (
  code text, first_name text, last_name text, dept text, loc text, title text, days_ago int,
  years int, reason exit_reason, answered boolean, main_reason exit_main_reason,
  rm int, rg int, rp int, rb int, rt int, again exit_answer, rec exit_answer,
  change_text text, right_text text, notes text, regretted boolean
) on commit drop;
insert into demo_leavers values
  ('LUM101', 'Rohan', 'Iyer', 'Engineering', 'Hyderabad', 'Software Engineer', 70, 3, 'resigned', true, 'growth', 4, 2, 3, 4, 4, 'maybe', 'yes',
   'I loved the work, but promotions felt like they depended on who you knew.', 'The platform team. Reviews were kind and sharp.', 'Senior role at a fintech. Asked twice about a promotion path.', true),
  ('LUM102', 'Sneha', 'Pillai', 'Design', 'Bengaluru', 'Product Designer', 105, 2, 'resigned', true, 'relocation', 5, 3, 3, 4, 5, 'yes', 'yes',
   'Moving to Pune for family. Would happily come back if we open an office there.', 'Design crits every Thursday.', 'Would rehire. Pune office would have kept her.', true),
  ('LUM103', 'Imran', 'Qureshi', 'Sales', 'Pune', 'Account Manager', 160, 2, 'resigned', true, 'work_life', 3, 3, 3, 1, 4, 'no', 'maybe',
   'Quarter-end crunch three quarters in a row. Something has to give.', null, 'Burnt out. Sales targets were raised mid-quarter twice.', false),
  ('LUM104', 'Kavya', 'Reddy', 'Sales', 'Hyderabad', 'Sales Development Rep', 30, 1, 'resigned', true, 'pay', 4, 3, 1, 3, 4, 'maybe', 'yes',
   'The base pay is well below the market for SDRs. The commission doesn''t make up for it.', 'My manager, Varun''s team, the energy on the floor.', '+40% offer. Our SDR band is behind.', true),
  ('LUM105', 'Aditya', 'Bose', 'Engineering', 'Remote', 'Senior Engineer', 20, 4, 'resigned', true, 'growth', 4, 2, 4, 4, 4, 'yes', 'yes',
   'Staff engineer roles exist on paper. I couldn''t see a way to one.', 'Remote really works here.', 'Left for a staff role. Regretted.', true),
  ('LUM106', 'Nikita', 'Shah', 'Product', 'Bengaluru', 'Product Manager', 200, 2, 'resigned', true, 'growth', 3, 2, 3, 3, 4, 'maybe', 'maybe',
   'PMs here don''t own outcomes, they run the roadmap.', null, null, false),
  ('LUM107', 'Faisal', 'Ahmed', 'Sales', 'Pune', 'Account Executive', 230, 1, 'let_go', false, null, null, null, null, null, null, null, null,
   null, null, 'Performance plan, not met.', false),
  ('LUM108', 'Tanvi', 'Kulkarni', 'People', 'Hyderabad', 'HR Associate', 255, 1, 'resigned', true, 'studies', 5, 4, 3, 5, 5, 'yes', 'yes',
   null, 'Everyone made time to teach me. I''d come back after my MBA.', 'MBA at IIM. Keep in touch.', false),
  ('LUM109', 'Gaurav', 'Joshi', 'Engineering', 'Hyderabad', 'Engineer', 290, 2, 'resigned', true, 'pay', 4, 3, 2, 4, 4, 'maybe', 'yes',
   'Our raises didn''t keep up with what the market moved to this year.', 'On-call is humane here.', null, false),
  ('LUM110', 'Meghana', 'Rao', 'Sales', 'Bengaluru', 'Account Executive', 310, 2, 'resigned', true, 'manager', 2, 3, 3, 2, 3, 'no', 'no',
   'More one-to-ones, fewer pipeline reviews. I never knew where I stood.', null, 'Raised concerns about her manager in March.', false),
  ('LUM111', 'Arvind', 'Menon', 'Design', 'Bengaluru', 'Visual Designer', 330, 1, 'end_of_contract', false, null, null, null, null, null, null, null, null,
   null, null, 'Contract role for the rebrand. Ended as planned.', false),
  ('LUM112', 'Pallavi', 'Desai', 'Product', 'Pune', 'Product Analyst', 345, 2, 'resigned', true, 'relocation', 4, 3, 3, 4, 4, 'yes', 'yes',
   null, 'The data team was generous with their time.', null, false),
  ('LUM113', 'Harsh', 'Vardhan', 'Engineering', 'Pune', 'QA Engineer', 120, 3, 'resigned', true, 'work_life', 3, 3, 3, 2, 4, 'maybe', 'maybe',
   'Release weeks ran into weekends too often.', null, null, false),
  ('LUM114', 'Ishita', 'Bhat', 'Sales', 'Hyderabad', 'Account Executive', 50, 2, 'other', false, null, null, null, null, null, null, null, null,
   null, null, 'Left at short notice for family reasons.', true),
  ('LUM115', 'Vivek', 'Nair', 'Engineering', 'Hyderabad', 'Engineer', 400, 2, 'resigned', true, 'pay', 4, 3, 3, 4, 4, 'maybe', 'yes', null, null, null, false),
  ('LUM116', 'Ritu', 'Sen', 'Sales', 'Pune', 'Account Executive', 480, 2, 'resigned', true, 'growth', 4, 3, 3, 4, 4, 'yes', 'yes', null, null, null, false),
  ('LUM117', 'Kiran', 'Das', 'Design', 'Bengaluru', 'Designer', 600, 3, 'resigned', true, 'relocation', 4, 4, 3, 4, 4, 'yes', 'yes', null, null, null, false);

insert into users (email, name, status)
select lower(first_name || '.' || last_name) || '@lumen.example', first_name || ' ' || last_name, 'disabled'
from demo_leavers;

insert into employees (user_id, emp_code, title, department_id, location_id, join_date, status,
                       last_working_day, exit_reason)
select u.id, l.code, l.title, d.id, loc.id,
       current_date - l.days_ago - (l.years * 365 + 40), 'exited',
       current_date - l.days_ago, l.reason
from demo_leavers l
join users u on u.email = lower(l.first_name || '.' || l.last_name) || '@lumen.example'
join departments d on d.name = l.dept
join locations loc on loc.name = l.loc;

insert into exit_interviews (employee_id, main_reason, rating_manager, rating_growth, rating_pay,
                             rating_balance, rating_team, work_again, recommend, change_text,
                             right_text, submitted_at)
select e.id, l.main_reason, l.rm, l.rg, l.rp, l.rb, l.rt, l.again, l.rec, l.change_text,
       l.right_text, now() - make_interval(days => l.days_ago + 3)
from demo_leavers l join employees e on e.emp_code = l.code
where l.answered;

insert into exit_hr_notes (employee_id, notes, regretted, updated_by)
select e.id, l.notes, l.regretted, (select id from employees where emp_code = 'LUM005')
from demo_leavers l join employees e on e.emp_code = l.code
where l.notes is not null or l.regretted;

-- 30b. Announcements: a pinned policy change everyone must confirm, an office notice, the
-- year-end party (moved from Moments), the CEO's all-hands note, and one waiting to go out.
do $$
declare
  v_hr  uuid := (select id from employees where emp_code = 'LUM005');
  v_ceo uuid := (select id from employees where emp_code = 'LUM001');
  v_blr uuid := (select id from locations where name = 'Bengaluru');
  v_eng uuid := (select id from departments where name = 'Engineering');
  v_id  uuid;
begin
  insert into announcements (title, body, created_by, publish_at, audience_all, sent_at, moment_id, created_at)
  select left(split_part(btrim(m.body), E'\n', 1), 120), m.body, m.author_id, m.created_at, true,
         m.created_at, m.id, m.created_at
  from moments m where m.kind = 'announcement';

  insert into announcements (title, body, created_by, publish_at, audience_all, created_at)
  values ('Q4 all-hands: thank you, and what''s next',
          E'Thank you for a strong quarter. Highlights:\n\n• Nova went live for two clients.\n• Three new clients signed.\n• We are hiring 6 engineers and 2 designers in Q1.',
          v_ceo, now() - interval '5 days', true, now() - interval '5 days');

  insert into announcements (title, body, created_by, publish_at, ends_on, audience_all, created_at)
  values ('Bengaluru office closed on Friday 8 January for deep cleaning',
          E'The Bengaluru office is closed on Friday 8 January for a deep clean. Please work from home that day.',
          v_hr, now() - interval '2 days', att_local_today() + 10, false, now() - interval '2 days')
  returning id into v_id;
  insert into announcement_audience values (v_id, 'location', v_blr);

  insert into announcements (title, body, created_by, publish_at, ends_on, audience_all, pinned,
                             needs_ack, created_at)
  values ('New leave policy from 1 January',
          E'From 1 January 2027:\n\n• Earned leave goes from 18 to 21 days a year.\n• Up to 10 unused days carry over to the next year.\n• Sick leave no longer needs a certificate for 1–2 days.\n\nThe full policy is in Policies. If anything is unclear, raise an HR ticket.',
          v_hr, now() - interval '1 day', att_local_today() + 33, true, true, true, now() - interval '1 day')
  returning id into v_id;

  insert into announcements (title, body, created_by, publish_at, audience_all, needs_ack, created_at)
  values ('Engineering: on-call rota changes',
          E'From January the on-call rota is weekly, Monday to Monday, with a 15-minute handover call at 11 am.',
          v_hr, now() + interval '6 days', false, true, now());
  insert into announcement_audience
  select a.id, 'department', v_eng from announcements a where a.title like 'Engineering: on-call%';

  perform job_announcements_send();

  -- Most people have read the policy change and confirmed it; Rahul hasn't yet.
  insert into announcement_reads (announcement_id, employee_id, opened_at, confirmed_at)
  select v_id, r.employee_id, now() - interval '20 hours',
         case when e.emp_code not in ('LUM014', 'LUM021', 'LUM024') then now() - interval '19 hours' end
  from ann_recipients(v_id) r join employees e on e.id = r.employee_id
  where e.emp_code not in ('LUM014', 'LUM027', 'LUM029');
  update notifications n set done_at = now(), read_at = now()
  from announcement_reads r join employees e on e.id = r.employee_id
  where r.announcement_id = v_id and r.confirmed_at is not null
    and n.ref = 'announcement:' || v_id || ':' || e.user_id;
end;
$$;

-- 30c. Events: a lunch in Bengaluru with places left, an online critique, a cricket match
-- that's full with people waiting, and last week's all-hands.
do $$
declare
  v_hr  uuid := (select id from employees where emp_code = 'LUM005');
  v_ceo uuid := (select id from employees where emp_code = 'LUM001');
  v_blr uuid := (select id from locations where name = 'Bengaluru');
  v_hyd uuid := (select id from locations where name = 'Hyderabad');
  v_des uuid := (select id from departments where name = 'Design');
  v_eng uuid := (select id from departments where name = 'Engineering');
  v_day date := att_local_today();
  v_id  uuid;
  v_at  timestamptz;
begin
  insert into events (title, about, starts_at, ends_at, reply_by, mode, location_id, venue, capacity,
                      audience_all, created_by, sent_at)
  values ('New year lunch',
          'Lunch for everyone in Bengaluru, with a short look back at the year from Meera. Vegetarian and vegan options; tell us about allergies in the note.',
          ((v_day + 10)::timestamp + time '13:00') at time zone 'Asia/Kolkata',
          ((v_day + 10)::timestamp + time '15:00') at time zone 'Asia/Kolkata',
          v_day + 7, 'in_person', v_blr, '4th floor terrace', 40, false, v_hr, now() - interval '1 day')
  returning id into v_id;
  insert into event_audience values (v_id, 'location', v_blr);
  insert into event_rsvps (event_id, employee_id, answer, going_since)
  select v_id, e.id, case when row_number() over (order by e.emp_code) % 4 = 0 then 'maybe' else 'going' end::event_answer,
         now() - interval '20 hours' + (row_number() over (order by e.emp_code)) * interval '1 minute'
  from employees e where e.location_id = v_blr and e.status in ('active', 'notice_period');
  update event_rsvps set going_since = null where answer <> 'going';

  insert into events (title, about, starts_at, ends_at, mode, meeting_url, audience_all, created_by, sent_at)
  values ('Design critique: Nova onboarding', 'Kavya walks through the new onboarding screens for Nova. Bring opinions.',
          ((v_day + 14)::timestamp + time '16:00') at time zone 'Asia/Kolkata',
          ((v_day + 14)::timestamp + time '17:00') at time zone 'Asia/Kolkata',
          'online', 'https://meet.google.com/abc-defg-hij', false, v_hr, now() - interval '2 hours')
  returning id into v_id;
  insert into event_audience values (v_id, 'department', v_des), (v_id, 'department', v_eng);

  insert into events (title, about, starts_at, ends_at, mode, location_id, venue, capacity,
                      audience_all, created_by, sent_at)
  values ('Cricket: Hyderabad vs Bengaluru',
          'Two teams of 11. Breakfast after the match. When it''s full, say Going to join the waitlist.',
          ((v_day + 25)::timestamp + time '07:00') at time zone 'Asia/Kolkata',
          ((v_day + 25)::timestamp + time '11:00') at time zone 'Asia/Kolkata',
          'in_person', v_hyd, 'Gachibowli stadium', 6, true, v_hr, now() - interval '3 days')
  returning id into v_id;
  insert into event_rsvps (event_id, employee_id, answer, going_since)
  select v_id, e.id, 'going', now() - interval '3 days' + (row_number() over (order by e.emp_code)) * interval '5 minutes'
  from employees e
  where e.status in ('active', 'notice_period') and e.emp_code not in ('LUM014', 'LUM005')
  order by e.emp_code limit 8;

  v_at := ((v_day - 11)::timestamp + time '17:00') at time zone 'Asia/Kolkata';
  insert into events (title, about, starts_at, ends_at, mode, location_id, venue, meeting_url,
                      audience_all, created_by, sent_at)
  values ('Q4 all-hands', 'The quarter in review, and plans for Q1.', v_at, v_at + interval '1 hour',
          'both', v_hyd, 'Town hall', 'https://meet.google.com/xyz-abcd-efg', true, v_ceo, v_at - interval '7 days')
  returning id into v_id;
  insert into event_rsvps (event_id, employee_id, answer, going_since)
  select v_id, e.id, 'going', v_at - interval '6 days'
  from employees e where e.status in ('active', 'notice_period') and e.emp_code <= 'LUM030';
end;
$$;

-- 30d. Pulse surveys: a fortnightly pulse with five closed rounds and one open now (Rahul
-- hasn't answered it yet), an office-move survey for Hyderabad, manager feedback scheduled for
-- later, a draft, and December's year-end check-in. Answers are made up but plausible.
do $$
declare
  v_hr     uuid := (select id from employees where emp_code = 'LUM005');
  v_rahul  uuid := (select id from employees where emp_code = 'LUM014');
  v_hyd    uuid := (select id from locations where name = 'Hyderabad');
  v_day    date := att_local_today();
  v_s      uuid;
  v_r      uuid;
  v_resp   uuid;
  v_q      record;
  v_n      integer;
  v_round  integer;
  v_staff  integer := (select count(*) from employees e
                       where e.status in ('active', 'notice_period') and e.archived_at is null);
  v_ch     integer[];
  v_open   date;
  v_comments text[] := array[
    'Release week was rough: too many late calls with the client. A proper on-call rota would help.',
    'Loving the Friday lunches.',
    'Hard to know what to work on when priorities change mid-sprint. A weekly note from leads would help.',
    'The VPN keeps dropping when I work from home. Raised a ticket, still waiting.',
    'More time for deep work, please. Fewer status meetings.',
    'My manager has been great this month.',
    'Would like clearer paths for promotion.',
    'The new laptop made a real difference.'];
begin
  perform setseed(0.51);

  -- The fortnightly pulse: every 2 weeks, open 5 days. Rounds 1-5 closed, round 6 open now.
  insert into surveys (title, about, created_by, draft, repeat_weeks, opens_on, open_days, remind,
                       audience_all, created_at)
  values ('Fortnightly pulse', 'Same five questions every two weeks, so we can see what changes.',
          v_hr, false, 2, v_day - 71, 5, true, true, now() - interval '75 days')
  returning id into v_s;
  insert into survey_questions (survey_id, position, kind, text, low_label, high_label, options)
  select v_s, q.n, (q.item ->> 'kind')::survey_question_kind, q.item ->> 'text', q.item ->> 'low',
         q.item ->> 'high',
         coalesce((select array_agg(o) from jsonb_array_elements_text(q.item -> 'options') o), '{}')
  from survey_templates t, jsonb_array_elements(t.questions) with ordinality as q(item, n)
  where t.key = 'pulse';

  for v_round in 1..6 loop
    v_open := v_day - 71 + (v_round - 1) * 14;
    insert into survey_rounds (survey_id, number, opens_on, closes_on, opened_at, invited,
                               reminded_at, finished_at)
    values (v_s, v_round, v_open, v_open + 4, v_open::timestamp + time '01:00', v_staff,
            case when v_round < 6 then (v_open + 2)::timestamp + time '01:00' end,
            case when v_round < 6 then (v_open + 5)::timestamp + time '01:00' end)
    returning id into v_r;
    v_n := case when v_round = 6 then 3 else 26 + v_round * 2 end;
    -- Who answered: Rahul in rounds 4 and 5, not yet in 6.
    insert into survey_participants (round_id, employee_id)
    select v_r, e.id from employees e
    where e.status in ('active', 'notice_period') and e.archived_at is null and e.id <> v_rahul
    order by random() limit (case when v_round in (4, 5) then v_n - 1 else v_n end);
    if v_round in (4, 5) then
      insert into survey_participants values (v_r, v_rahul);
    end if;
    for i in 1..v_n loop
      insert into survey_responses (round_id) values (v_r) returning id into v_resp;
      for v_q in select * from survey_questions where survey_id = v_s order by position loop
        if v_q.kind = 'enps' then
          insert into survey_answers (response_id, question_id, value)
          -- More promoters each round, so the trend climbs.
          values (v_resp, v_q.id, case
            when random() < 0.36 + v_round * 0.03 then 9 + floor(random() * 2)::int
            when random() < 0.6 then 7 + floor(random() * 2)::int
            else 2 + floor(random() * 5)::int end);
        elsif v_q.kind = 'rating' then
          insert into survey_answers (response_id, question_id, value)
          values (v_resp, v_q.id, (array[5,5,4,4,4,4,3,3,2,1])[1 + floor(random() * 10)::int]);
        elsif v_q.kind = 'multi' then
          select array_agg(o - 1 order by o) into v_ch
          from generate_series(1, cardinality(v_q.options)) o where random() < 0.3;
          insert into survey_answers (response_id, question_id, choices)
          values (v_resp, v_q.id, coalesce(v_ch, array[cardinality(v_q.options) - 1]));
        elsif random() < 0.35 then
          insert into survey_answers (response_id, question_id, comment)
          values (v_resp, v_q.id, v_comments[1 + floor(random() * cardinality(v_comments))::int]);
        end if;
      end loop;
    end loop;
  end loop;

  -- Hyderabad office move: once, open now, for the Hyderabad office.
  insert into surveys (title, about, created_by, draft, opens_on, closes_on, remind, audience_all)
  values ('Hyderabad office move', 'We move to the new floor in March. Tell us what matters to you.',
          v_hr, false, v_day - 2, v_day + 9, true, false)
  returning id into v_s;
  insert into survey_audience values (v_s, 'location', v_hyd);
  insert into survey_questions (survey_id, position, kind, text, low_label, high_label, options) values
    (v_s, 1, 'single', 'How do you usually get to the office?', null, null, array['Metro', 'Bus', 'Car', 'Two-wheeler', 'Walk or cycle']),
    (v_s, 2, 'multi', 'What should the new floor have?', null, null, array['Quiet rooms', 'More meeting rooms', 'Standing desks', 'A bigger kitchen', 'Lockers']),
    (v_s, 3, 'rating', 'How happy are you with the current office?', 'Not at all', 'Very', '{}'),
    (v_s, 4, 'comment', 'Anything else about the move?', null, null, '{}');
  insert into survey_rounds (survey_id, number, opens_on, closes_on, opened_at, invited)
  values (v_s, 1, v_day - 2, v_day + 9, now() - interval '2 days', 19);

  -- Manager feedback: scheduled, opens in 18 days.
  insert into surveys (title, about, created_by, draft, opens_on, closes_on, remind, audience_all)
  values ('Manager feedback (H2)', 'How your manager helped you this half. Anonymous, like every survey.',
          v_hr, false, v_day + 18, v_day + 29, true, true)
  returning id into v_s;
  insert into survey_questions (survey_id, position, kind, text, low_label, high_label, options)
  select v_s, q.n, (q.item ->> 'kind')::survey_question_kind, q.item ->> 'text', q.item ->> 'low',
         q.item ->> 'high',
         coalesce((select array_agg(o) from jsonb_array_elements_text(q.item -> 'options') o), '{}')
  from survey_templates t, jsonb_array_elements(t.questions) with ordinality as q(item, n)
  where t.key = 'manager';
  insert into survey_rounds (survey_id, number, opens_on, closes_on) values (v_s, 1, v_day + 18, v_day + 29);

  -- A draft.
  insert into surveys (title, about, created_by, draft, opens_on, closes_on, remind, audience_all)
  values ('Benefits wish list', '', v_hr, true, v_day + 7, v_day + 14, true, true)
  returning id into v_s;
  insert into survey_questions (survey_id, position, kind, text, options) values
    (v_s, 1, 'multi', 'Which benefits would you use most?', array['Gym membership', 'Learning budget', 'Better health cover', 'Meal cards']),
    (v_s, 2, 'comment', 'Anything we missed?', '{}');

  -- Year-end check-in: once, closed a week ago. Rahul answered.
  insert into surveys (title, about, created_by, draft, opens_on, closes_on, remind, audience_all, created_at)
  values ('Year-end check-in', 'A look back at the year.', v_hr, false, v_day - 17, v_day - 7, true, true,
          now() - interval '20 days')
  returning id into v_s;
  insert into survey_questions (survey_id, position, kind, text, low_label, high_label, options) values
    (v_s, 1, 'enps', 'How likely are you to recommend Lumen as a place to work?', null, null, '{}'),
    (v_s, 2, 'rating', 'How was your year at Lumen?', 'Hard', 'Great', '{}'),
    (v_s, 3, 'comment', 'What should we do more of next year?', null, null, '{}');
  insert into survey_rounds (survey_id, number, opens_on, closes_on, opened_at, invited, reminded_at, finished_at)
  values (v_s, 1, v_day - 17, v_day - 7, now() - interval '17 days', v_staff, now() - interval '9 days',
          now() - interval '6 days')
  returning id into v_r;
  insert into survey_participants (round_id, employee_id)
  select v_r, e.id from employees e
  where e.status in ('active', 'notice_period') and e.archived_at is null and e.id <> v_rahul
  order by random() limit 29;
  insert into survey_participants values (v_r, v_rahul);
  for i in 1..30 loop
    insert into survey_responses (round_id) values (v_r) returning id into v_resp;
    for v_q in select * from survey_questions where survey_id = v_s order by position loop
      if v_q.kind = 'enps' then
        insert into survey_answers (response_id, question_id, value)
        values (v_resp, v_q.id, (array[10,9,9,8,8,7,7,6,9,10,5,8])[1 + floor(random() * 12)::int]);
      elsif v_q.kind = 'rating' then
        insert into survey_answers (response_id, question_id, value)
        values (v_resp, v_q.id, (array[5,4,4,4,3,3,5,2])[1 + floor(random() * 8)::int]);
      elsif random() < 0.4 then
        insert into survey_answers (response_id, question_id, comment)
        values (v_resp, v_q.id, v_comments[1 + floor(random() * cardinality(v_comments))::int]);
      end if;
    end loop;
  end loop;

  -- Rahul's bell: the open pulse is waiting on him.
  perform notify(u.id, 'company', 'survey.open', 'Please answer ', 'Fortnightly pulse',
                 ' by ' || notify_day(r.closes_on) || '. It''s anonymous.',
                 '/surveys?round=' || r.id, 'survey:' || r.id, true, false)
  from survey_rounds r join surveys s on s.id = r.survey_id
  join employees e on e.id = v_rahul join users u on u.id = e.user_id
  where s.title = 'Fortnightly pulse' and r.number = 6;
end;
$$;

-- 30e. Knowledge base: articles and FAQs for each team's space, with versions, reads and
-- votes. One IT article is due for review; one HR article has an unpublished draft.
do $$
declare
  v_today date := att_local_today();
  v_id    uuid;
  v_e     record;
  v_staff uuid[] := array(select e.id from employees e
                          where e.status in ('active', 'notice_period') and e.archived_at is null
                          order by e.emp_code);
begin
  perform setseed(0.52);
  for v_e in
    select * from (values
      ('it', 'article', 'LUM006', 'Connecting to the VPN from home', 3, 12,
       '<p>You need the VPN for the code repositories, the staging servers and client tools. Email, Atrium and Google Drive work without it.</p><h2>1. Install the client</h2><ol><li>Open <b>Self Service</b> on your laptop and install <b>Lumen VPN</b>.</li><li>Sign in with your work email and approve the prompt on your phone.</li><li>Pick the server nearest to you: Hyderabad, Bengaluru or Pune.</li></ol><blockquote>On hotel or airport Wi-Fi, accept the Wi-Fi''s own sign-in page first, then connect the VPN.</blockquote><h2>2. If it won''t connect</h2><pre>lumen-vpn --reset\nlumen-vpn connect hyd-1</pre><p>Still stuck? Raise an IT ticket with a screenshot of the error.</p>',
       'IT and data security', 6, 48, 46, 210),
      ('it', 'article', 'LUM024', 'Getting a new laptop or a replacement', 6, 40,
       '<p>Ask through <b>My assets → Request</b>. Your manager approves it, then IT prepares the laptop.</p><ul><li>From stock: ready the next working day.</li><li>Ordered: about 3 working days.</li></ul><p>Bring the old laptop to IT when you collect the new one.</p>',
       null, 3, 12, 10, 60),
      ('it', 'article', 'LUM025', 'Printer setup (Bengaluru and Pune)', 3, 120,
       '<p>Both offices use the <b>Lumen-Print</b> queue. Add it from <b>System settings → Printers</b> and pick the floor you sit on.</p>',
       null, 2, 10, 8, 25),
      ('it', 'faq', 'LUM006', 'How do I reset my password?', 6, 20,
       'Go to My settings → Sign-in → Change password. If you are locked out, raise an IT ticket and we reset it within an hour.',
       null, 1, 22, 22, 40),
      ('it', 'faq', 'LUM024', 'What Wi-Fi do guests use?', 6, 15,
       'Lumen-Guest. The password is on the screen at reception and changes every Monday.', null, 1, 4, 4, 12),
      ('it', 'faq', 'LUM006', 'Can I use my own laptop?', 12, 60,
       'Not for client work. Personal devices can use email and Atrium in a browser only.', null, 1, 6, 5, 10),
      ('hr', 'article', 'LUM005', 'How leave carry-forward works', 6, 30,
       '<p>Up to <b>10 days</b> of unused earned leave carry into the next year. Anything above that lapses on 31 March.</p><h2>Sick and casual leave</h2><p>These don''t carry forward.</p><p>See your balance on the <b>Leaves</b> page.</p>',
       'Leave policy', 4, 30, 27, 160),
      ('hr', 'article', 'LUM005', 'Payroll dates for 2027', 12, 0,
       '<p>Salaries are paid on the <b>last working day</b> of each month. Payslips appear on the 1st.</p><p>Changes to bank details made after the 20th apply from the following month.</p>',
       null, 1, 9, 9, 90),
      ('hr', 'faq', 'LUM022', 'When do I get my Form 16?', 12, 45,
       'By 15 June every year, in My documents.', null, 1, 8, 8, 30),
      ('hr', 'faq', 'LUM005', 'Who is my HR contact?', 6, 10,
       'Ananya Sharma for Hyderabad and Remote, Deepika Krishnan for Bengaluru and Pune.', null, 1, 3, 3, 15),
      ('finance', 'article', 'LUM007', 'Claiming travel expenses', 6, 25,
       '<p>Claim within <b>30 days</b> of travelling. Keep every receipt over ₹500.</p><ol><li>Fill in the expense claim form.</li><li>Attach receipts as one PDF.</li><li>Send it to your manager, then Finance pays it with the next salary.</li></ol>',
       'Travel and expenses', 3, 20, 17, 120),
      ('finance', 'faq', 'LUM026', 'When are expenses paid?', 6, 20,
       'With the next salary, if your manager approves the claim by the 20th.', null, 1, 7, 6, 20),
      ('facilities', 'article', 'LUM022', 'Booking a parking spot in Hyderabad', 6, 35,
       '<p>Parking is first come, first served on B2. Two-wheelers park on B1.</p><p>Visitors: ask reception for a day pass.</p>',
       null, 2, 6, 5, 70),
      ('facilities', 'faq', 'LUM022', 'Where is the first-aid kit?', 12, 50,
       'Next to the kitchen on every floor, and at reception.', null, 1, 2, 2, 8)
    ) as t(space, kind, owner, title, months, reviewed_ago, body, policy, versions, votes, yes, reads)
  loop
    insert into kb_entries (space, kind, title, body, body_text, policy_id, owner_id, review_months,
                            reviewed_on, published_at, version, created_by, created_at, updated_at)
    values (v_e.space::ticket_team, v_e.kind::kb_kind, v_e.title, v_e.body,
            regexp_replace(replace(v_e.body, '\n', ' '), '<[^>]+>', ' ', 'g'),
            (select p.id from policies p where p.title = v_e.policy),
            (select e.id from employees e where e.emp_code = v_e.owner),
            v_e.months, v_today - v_e.reviewed_ago, now() - interval '200 days', v_e.versions,
            (select e.id from employees e where e.emp_code = v_e.owner), now() - interval '200 days',
            now() - make_interval(days => v_e.reviewed_ago))
    returning id into v_id;
    update kb_entries set body = replace(body, '\n', E'\n') where id = v_id;
    insert into kb_versions (entry_id, version, title, body, body_text, note, published_by, published_at)
    select v_id, n, v_e.title, k.body, k.body_text,
           case when n = 1 then 'First version' when n = v_e.versions then 'Reviewed and updated' else 'Small fixes' end,
           k.owner_id,
           now() - make_interval(days => v_e.reviewed_ago + (v_e.versions - n) * 40)
    from kb_entries k, generate_series(1, v_e.versions) n where k.id = v_id;
    insert into kb_votes (entry_id, employee_id, helpful)
    select v_id, x.id, x.n <= v_e.yes
    from (select s.id, row_number() over (order by random()) as n from unnest(v_staff) s(id)) x
    where x.n <= v_e.votes;
    insert into kb_reads (entry_id, employee_id, day)
    select v_id, v_staff[1 + floor(random() * cardinality(v_staff))::int], v_today - floor(random() * 28)::int
    from generate_series(1, v_e.reads)
    on conflict do nothing;
  end loop;

  -- The printer article is overdue: its owner has been told.
  perform notify_employee(k.owner_id, 'reminder', 'kb.review', 'Time to check ', k.title,
                          ' is still right: mark it reviewed or update it.',
                          '/knowledge/' || k.id, 'kb:' || k.id || ':review', true, false)
  from kb_entries k where k.title = 'Printer setup (Bengaluru and Pune)';
  update kb_entries set review_told_at = now() - interval '2 months'
  where title = 'Printer setup (Bengaluru and Pune)';

  -- HR is reworking the payroll article.
  update kb_entries
  set draft_title = 'Payroll dates for 2027',
      draft_body = body || '<p><b>New:</b> reimbursements are paid with the salary from April.</p>',
      draft_body_text = body_text || ' New: reimbursements are paid with the salary from April.'
  where title = 'Payroll dates for 2027';

  -- An IT draft nobody else sees yet, for Engineering only.
  insert into kb_entries (space, kind, title, body, body_text, owner_id, audience_all, created_by)
  select 'it', 'article', 'Moving to the new device management tool',
         '<p>From February every laptop moves to the new tool. IT will book a 15-minute slot with you.</p>',
         'From February every laptop moves to the new tool. IT will book a 15-minute slot with you.',
         e.id, false, e.id
  from employees e where e.emp_code = 'LUM006'
  returning id into v_id;
  insert into kb_audience select v_id, 'department', d.id from departments d where d.name = 'Engineering';
end;
$$;

-- 30f. Desk and room booking: Hyderabad floors 3 and 2, Bengaluru floor 1. Floor 3 is
-- busy today and tomorrow; Rahul has D-14 today (not checked in yet) and a Tue/Thu series;
-- one desk is blocked and two are kept for Product design. Rooms are busy most mornings.
do $$
declare
  v_hyd   uuid := (select id from locations where name = 'Hyderabad');
  v_blr   uuid := (select id from locations where name = 'Bengaluru');
  v_today date := att_local_today();
  v_f3    uuid;
  v_f2    uuid;
  v_f1    uuid;
  v_rahul uuid := (select id from employees where emp_code = 'LUM014');
  v_dk    uuid := (select id from employees where emp_code = 'LUM022');
  v_n     integer := 1;
  v_d     date;
  v_series uuid;
begin
  insert into booking_floors (location_id, name, position, width, height) values (v_hyd, 'Floor 3', 1, 44, 24) returning id into v_f3;
  insert into booking_floors (location_id, name, position) values (v_hyd, 'Floor 2', 2) returning id into v_f2;
  insert into booking_floors (location_id, name, position) values (v_blr, 'Floor 1', 1) returning id into v_f1;

  insert into booking_spaces (floor_id, kind, name, x, y, w, h, capacity, features) values
    (v_f3, 'room', 'Banyan', 1, 1, 11, 6, 8, array['Screen', 'Video call kit']),
    (v_f3, 'room', 'Neem', 1, 8, 11, 4, 4, array['Screen']),
    (v_f2, 'room', 'Peepal', 1, 1, 12, 8, 12, array['Video call kit', 'Whiteboard']),
    (v_f2, 'room', 'Tulsi', 1, 10, 4, 3, 2, array['Phone booth']),
    (v_f1, 'room', 'Gulmohar', 1, 1, 10, 6, 6, array['Screen']);

  -- Floor 3: four columns of six desks.
  for c in 0..3 loop
    for r in 0..5 loop
      insert into booking_spaces (floor_id, kind, name, area, x, y, w, h, features)
      values (v_f3, 'desk', 'D-' || lpad(v_n::text, 2, '0'),
              case when c = 3 then 'Window side' else 'Open area' end,
              15 + c * 7 + (r % 2) * 3, 2 + (r / 2) * 8, 3, 3,
              case when r % 2 = 0 then array['Monitor'] else array['Monitor', 'Standing desk'] end);
      v_n := v_n + 1;
    end loop;
  end loop;
  -- Floor 2 and Bengaluru: smaller.
  for i in 1..12 loop
    insert into booking_spaces (floor_id, kind, name, area, x, y, w, h, features)
    values (v_f2, 'desk', 'E-' || lpad(i::text, 2, '0'), 'Open area',
            16 + ((i - 1) % 4) * 4, 2 + ((i - 1) / 4) * 6, 3, 3, array['Monitor']);
    insert into booking_spaces (floor_id, kind, name, area, x, y, w, h, features)
    values (v_f1, 'desk', 'B-' || lpad(i::text, 2, '0'), 'Open area',
            14 + ((i - 1) % 4) * 4, 2 + ((i - 1) / 4) * 6, 3, 3, array['Monitor']);
  end loop;

  update booking_spaces set team_id = (select id from teams where name = 'Product design')
  where floor_id = v_f3 and name in ('D-22', 'D-23');
  insert into booking_blocks (space_id, from_day, to_day, reason, created_by)
  select id, v_today, v_today + 14, 'New chair on the way', v_dk
  from booking_spaces where floor_id = v_f3 and name = 'D-24';

  -- Who's on floor 3 today and on the next working day.
  for v_d in select d::date from generate_series(v_today, v_today + 3, interval '1 day') d
             where extract(isodow from d) <= 5 limit 2 loop
    insert into bookings (space_id, kind, employee_id, day, slot, status, checked_in_at)
    select s.id, 'desk', e.id, v_d, int4range(0, 2),
           -- Today everyone else has checked in already.
           case when v_d = v_today then 'checked_in' else 'booked' end::booking_status,
           case when v_d = v_today then (v_d + time '09:15') at time zone 'Asia/Kolkata' end
    from (values ('LUM002', 'D-02'), ('LUM009', 'D-09'), ('LUM011', 'D-10'), ('LUM016', 'D-11'),
                 ('LUM024', 'D-05'), ('LUM006', 'D-03'), ('LUM027', 'D-16'), ('LUM022', 'D-17'),
                 ('LUM035', 'D-20'), ('LUM101', 'D-21')) as x(code, desk)
    join employees e on e.emp_code = x.code
    join booking_spaces s on s.floor_id = v_f3 and s.name = x.desk;
    -- A morning and an afternoon on one desk.
    insert into bookings (space_id, kind, employee_id, day, slot, status, checked_in_at)
    select s.id, 'desk', e.id, v_d, int4range(0, 1),
           case when v_d = v_today then 'checked_in' else 'booked' end::booking_status,
           case when v_d = v_today then (v_d + time '09:40') at time zone 'Asia/Kolkata' end
    from employees e, booking_spaces s
    where e.emp_code = 'LUM104' and s.floor_id = v_f3 and s.name = 'D-07';
    insert into bookings (space_id, kind, employee_id, day, slot)
    select s.id, 'desk', e.id, v_d, int4range(1, 2) from employees e, booking_spaces s
    where e.emp_code = 'LUM114' and s.floor_id = v_f3 and s.name = 'D-07';
  end loop;

  -- Rahul: D-14 today, and D-14 every Tuesday and Thursday for six weeks.
  insert into booking_series (employee_id, space_id, weekdays, until)
  select v_rahul, s.id, array[2, 4], v_today + 42 from booking_spaces s where s.floor_id = v_f3 and s.name = 'D-14'
  returning id into v_series;
  insert into bookings (space_id, kind, employee_id, day, slot, series_id)
  select s.id, 'desk', v_rahul, d::date, int4range(0, 2), v_series
  from booking_spaces s, generate_series(v_today, v_today + 42, interval '1 day') d
  where s.floor_id = v_f3 and s.name = 'D-14' and extract(isodow from d) in (2, 4)
    and not exists (select 1 from holidays h where h.date = d::date and not h.is_optional
                    and (h.location_id is null or h.location_id = v_hyd));
  insert into bookings (space_id, kind, employee_id, day, slot)
  select s.id, 'desk', v_rahul, v_today, int4range(0, 2) from booking_spaces s
  where s.floor_id = v_f3 and s.name = 'D-14'
    and not exists (select 1 from bookings b where b.employee_id = v_rahul and b.day = v_today);
  -- Seeded after 10:30, a morning booking would be released at once: make today's an afternoon.
  if bk_local_now()::time >= time '10:30' then
    update bookings set slot = int4range(1, 2)
    where employee_id = v_rahul and day = v_today;
  end if;
  -- And last week: one checked in, one released.
  insert into bookings (space_id, kind, employee_id, day, slot, status, checked_in_at, ended_at)
  select s.id, 'desk', v_rahul, v_today - 2, int4range(0, 2), 'checked_in', ((v_today - 2) + time '09:42') at time zone 'Asia/Kolkata', null
  from booking_spaces s where s.floor_id = v_f3 and s.name = 'D-14';
  insert into bookings (space_id, kind, employee_id, day, slot, status, ended_at)
  select s.id, 'desk', v_rahul, v_today - 3, int4range(0, 2), 'released', (v_today - 3) + time '05:00'
  from booking_spaces s where s.floor_id = v_f3 and s.name = 'D-07';

  -- Meeting rooms over the next two working weeks. Today's that have already started were
  -- checked in. Rahul has a vendor call tomorrow and sprint planning every Monday.
  for v_d in select d::date from generate_series(v_today, v_today + 16, interval '1 day') d
             where extract(isodow from d) <= 5
               and not exists (select 1 from holidays h where h.date = d::date and not h.is_optional
                               and (h.location_id is null or h.location_id = v_hyd)) loop
    insert into bookings (space_id, kind, employee_id, day, slot, title, status, checked_in_at)
    select s.id, 'room', e.id, v_d, int4range(x.f, x.t), x.title,
           case when v_d = v_today and bk_local_now() >= v_d + make_interval(mins => x.f)
                then 'checked_in' else 'booked' end::booking_status,
           case when v_d = v_today and bk_local_now() >= v_d + make_interval(mins => x.f)
                then (v_d + make_interval(mins => x.f + 3)) at time zone 'Asia/Kolkata' end
    from (values ('Banyan', 570, 630, 'Design review', 'LUM022', true),
                 ('Neem', 660, 720, 'Arjun / Neha 1:1', 'LUM002', true),
                 ('Neem', 960, 1020, 'Interview', 'LUM006', false),
                 ('Peepal', 600, 750, 'Q1 kickoff · Engineering', 'LUM006', false),
                 ('Tulsi', 720, 750, 'Call', 'LUM009', true)) as x(room, f, t, title, code, daily)
    join employees e on e.emp_code = x.code
    join booking_spaces s on s.kind = 'room' and s.name = x.room
    where x.daily or v_d = v_today;
  end loop;
  insert into bookings (space_id, kind, employee_id, day, slot, title)
  select s.id, 'room', v_rahul, d::date, int4range(900, 930), 'Call with the laptop vendor'
  from booking_spaces s,
       (select d from generate_series(v_today + 1, v_today + 5, interval '1 day') d
        where extract(isodow from d) <= 5 order by d limit 1) n(d)
  where s.name = 'Tulsi';
  insert into booking_series (employee_id, space_id, weekdays, until)
  select v_rahul, s.id, array[1], v_today + 42 from booking_spaces s where s.name = 'Banyan'
  returning id into v_series;
  insert into bookings (space_id, kind, employee_id, day, slot, title, series_id)
  select s.id, 'room', v_rahul, d::date, int4range(840, 930), 'Sprint planning', v_series
  from booking_spaces s, generate_series(v_today + 1, v_today + 42, interval '1 day') d
  where s.name = 'Banyan' and extract(isodow from d) = 1
    and not exists (select 1 from holidays h where h.date = d::date and not h.is_optional
                    and (h.location_id is null or h.location_id = v_hyd));
end;
$$;

-- 30g. Concerns. Rahul has a named one under way; the others fill the handlers' inbox, one of
-- them late and with the CEO.
-- The anonymous harassment case opens with the demo case code RC-7Q4M-9KX2-HB6T.
do $$
declare
  v_today date := att_local_today();
  v_rahul uuid := (select id from employees where emp_code = 'LUM014');
  v_neha  uuid := (select id from employees where emp_code = 'LUM009');
  v_hr    uuid := (select id from employees where emp_code = 'LUM005');
  v_id    uuid;
begin
  -- Rahul: on-call weekends always go to the same people. Acknowledged, being looked into.
  insert into concerns (kind, anonymous, reporter_id, body, happened_on, place, people, status, handler_id,
                        received_at, acknowledge_by, outcome_by, acknowledged_at)
  values ('unfair', false, v_rahul,
          'My manager gives the on-call weekends to the same three people every month and never to the people he sits with. When we asked, he said it builds character. It has been going on since August.',
          v_today - 40, 'Platform team', 'Our manager', 'investigating', v_hr,
          now() - interval '6 days', v_today - 4, v_today + 24, now() - interval '5 days')
  returning id into v_id;
  insert into concern_messages (concern_id, from_reporter, handler_id, body, created_at) values
    (v_id, false, v_hr, 'Thank you for raising this. I''m looking at the rota for the last four months and will get back to you by the end of the month.', now() - interval '5 days'),
    (v_id, true, null, 'December looks the same so far.', now() - interval '2 days');
  insert into concern_messages (concern_id, from_reporter, handler_id, internal, body, created_at) values
    (v_id, false, v_hr, true, 'Rota confirms it: 11 of 16 weekends went to the same three people. Talking to the manager this week.', now() - interval '1 day');

  -- Anonymous harassment, with the Internal Committee.
  insert into concerns (kind, anonymous, code_hash, body, happened_on, place, people, status, handler_id,
                        received_at, acknowledge_by, outcome_by, acknowledged_at)
  values ('harassment', true, rc_code_hash('RC-7Q4M-9KX2-HB6T'),
          'On the night of the client dinner, a senior colleague made repeated comments about my appearance in front of the team, and messaged me afterwards.',
          v_today - 9, 'Client dinner, Hyderabad', 'A senior colleague', 'investigating', v_hr,
          now() - interval '3 days', v_today - 1, v_today + 87, now() - interval '2 days')
  returning id into v_id;
  insert into concern_messages (concern_id, from_reporter, handler_id, body, created_at) values
    (v_id, false, v_hr, 'Thank you for telling us. We take this seriously and have started looking into it. Could you tell us who else was at the table?', now() - interval '2 days'),
    (v_id, true, null, 'Three people from the delivery team were there.', now() - interval '2 days' + interval '8 hours'),
    (v_id, false, v_hr, 'Thank you, that helps. We will speak to the people who were there this week, without saying who reported it.', now() - interval '1 day');

  -- For the handlers' inbox: new, late and closed ones.
  insert into concerns (kind, anonymous, code_hash, body, place, received_at, acknowledge_by, outcome_by)
  values ('safety', true, rc_code_hash('RC-2HFD-87QW-ZK5M'),
          'The fire exit on floor 2 has been blocked by boxes for a week.', 'Hyderabad, floor 2',
          now() - interval '1 day', rc_working_days_after(v_today - 1, 2), v_today + 29);
  insert into concerns (kind, anonymous, reporter_id, body, received_at, acknowledge_by, outcome_by)
  values ('unfair', false, v_neha, 'I was left out of the promotion round although my manager put me forward. Nobody can tell me why.',
          now() - interval '2 days', rc_working_days_after(v_today - 2, 2), v_today + 28);
  insert into concerns (kind, anonymous, code_hash, body, status, handler_id, received_at, acknowledge_by,
                        outcome_by, acknowledged_at)
  values ('unfair', true, rc_code_hash('RC-9TQZ-5MEC-4WXB'),
          'Expense claims from our team take twice as long to be approved as anyone else''s.', 'investigating', v_hr,
          now() - interval '31 days', v_today - 29, v_today - 1, now() - interval '30 days');
  insert into concerns (kind, anonymous, code_hash, body, received_at, acknowledge_by, outcome_by)
  values ('ethics', true, rc_code_hash('RC-6YNC-7PLS-3DRV'),
          'A vendor for the office move is owned by a relative of someone who approved the contract.',
          now() - interval '4 days', rc_working_days_after(v_today - 4, 2), v_today + 26);
  insert into concerns (kind, anonymous, reporter_id, body, status, handler_id, received_at, acknowledge_by,
                        outcome_by, acknowledged_at, closed_at, outcome, closing_note)
  values ('safety', false, v_neha, 'The parking lot lights have been out for two weeks.', 'closed', v_hr,
          now() - interval '50 days', v_today - 48, v_today - 20, now() - interval '49 days',
          now() - interval '40 days', 'upheld', 'Facilities replaced the lights and added two more near the gate. Thank you for telling us.');
  -- The late one has missed its deadline: it goes to the CEO, as the daily job would.
  perform job_concerns_run(now());
end;
$$;

-- 31. Notifications. Building the demo set off every trigger at once (hundreds of tickets and
-- policy notices, all "just now"); keep the ones that read like a real inbox, add a few, and
-- never email any of them.
delete from notifications
where type in ('ticket.new', 'ticket.requester_reply', 'ticket.reply', 'policy.published',
               'exit.interview');
update notifications set email_state = 'none';
update notifications set created_at = now() - (random() * interval '3 days');

do $$
begin
perform notify(u.id, 'reminder', 'policy.published', 'Please read and confirm ', p.title,
              ' by ' || notify_day(v.confirm_by), '/policies/' || p.id, 'policy:' || p.id, false, false)
from users u
cross join policies p
join policy_versions v on v.policy_id = p.id and v.version = policies_required_version(p.id)
where u.email = 'rahul.verma@lumen.example' and p.needs_ack and v.confirm_by is not null
  and not policies_confirmed(p.id, (select e.id from employees e where e.user_id = u.id));

perform notify(u.id, 'helpdesk', 'ticket.assigned', 'Ticket ', helpdesk_ref(t.team, t.number),
              ' "' || t.subject || '" was assigned to you', '/help/' || t.id, 'ticket:' || t.id, false, false)
from tickets t
join employees e on e.id = t.assignee_id
join users u on u.id = e.user_id
where t.status in ('open', 'in_progress');
end;
$$;

update notifications set email_state = 'none';
update notifications set created_at = now() - (random() * interval '30 hours')
where created_at > now() - interval '1 minute';
-- Older ones were seen, except what still waits on someone.
update notifications set read_at = created_at + interval '1 hour'
where created_at < now() - interval '1 day' and not needs_action;

commit;
