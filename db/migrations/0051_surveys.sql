-- 0051: pulse surveys. HR, the CEO and admins (survey.manage) ask everyone, or departments,
-- offices and teams of 5 or more, a few short questions, once or every 1, 2 or 4 weeks.
--
-- Always anonymous. Who has answered a round (survey_participants: for reminders and the
-- person's own "Done" list) is kept apart from what was said (survey_responses and
-- survey_answers), and neither side has a time on it, so the two can't be joined.

create type survey_question_kind as enum ('enps', 'rating', 'single', 'multi', 'comment');

create table surveys (
  id           uuid primary key default gen_random_uuid(),
  title        text not null check (char_length(title) between 1 and 120),
  about        text not null default '' check (char_length(about) <= 1000),
  created_by   uuid not null references employees (id),
  -- Not scheduled yet: nobody sees it, and it can still change freely.
  draft        boolean not null default true,
  -- Null: once. Otherwise a new round every 1, 2 or 4 weeks.
  repeat_weeks integer check (repeat_weeks in (1, 2, 4)),
  -- The first round's dates; for a repeating survey each round is open for open_days.
  opens_on     date not null,
  closes_on    date,
  open_days    integer check (open_days between 1 and 14),
  remind       boolean not null default true,
  audience_all boolean not null default true,
  -- A repeating survey that was stopped gets no new rounds.
  stopped_at   timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check ((repeat_weeks is null and closes_on is not null and closes_on >= opens_on and open_days is null)
      or (repeat_weeks is not null and closes_on is null and open_days is not null
          and open_days < repeat_weeks * 7))
);

create table survey_audience (
  survey_id uuid not null references surveys (id) on delete cascade,
  kind      text not null check (kind in ('department', 'location', 'team')),
  ref_id    uuid not null,
  primary key (survey_id, kind, ref_id)
);

create table survey_questions (
  id         uuid primary key default gen_random_uuid(),
  survey_id  uuid not null references surveys (id) on delete cascade,
  position   integer not null,
  kind       survey_question_kind not null,
  text       text not null check (char_length(text) between 1 and 300),
  -- Rating 1–5: the words at each end.
  low_label  text check (char_length(low_label) <= 40),
  high_label text check (char_length(high_label) <= 40),
  -- Choose one / choose any: 2 to 8 options.
  options    text[] not null default '{}',
  unique (survey_id, position)
);

create table survey_rounds (
  id          uuid primary key default gen_random_uuid(),
  survey_id   uuid not null references surveys (id) on delete cascade,
  number      integer not null,
  opens_on    date not null,
  closes_on   date not null check (closes_on >= opens_on),
  -- When people were told it's open, and how many it reached then.
  opened_at   timestamptz,
  invited     integer,
  reminded_at timestamptz,
  -- Closed, and the "Needs you" items for it cleared.
  finished_at timestamptz,
  unique (survey_id, number)
);
create index survey_rounds_open_idx on survey_rounds (opens_on, closes_on) where finished_at is null;

-- Who has answered a round. No time, no link to the answers.
create table survey_participants (
  round_id    uuid not null references survey_rounds (id) on delete cascade,
  employee_id uuid not null references employees (id) on delete cascade,
  primary key (round_id, employee_id)
);
create index survey_participants_employee_idx on survey_participants (employee_id);

-- One person's answers to a round, without the person and without a time.
create table survey_responses (
  id       uuid primary key default gen_random_uuid(),
  round_id uuid not null references survey_rounds (id) on delete cascade
);
create index survey_responses_round_idx on survey_responses (round_id);

create table survey_answers (
  response_id uuid not null references survey_responses (id) on delete cascade,
  question_id uuid not null references survey_questions (id) on delete cascade,
  -- eNPS 0–10, rating 1–5, or the chosen option's position (from 0).
  value       integer,
  -- Choose any: the chosen options' positions.
  choices     integer[],
  comment     text check (char_length(comment) <= 2000),
  primary key (response_id, question_id)
);

-- Starter question sets to copy from.
create table survey_templates (
  key       text primary key,
  name      text not null,
  position  integer not null,
  -- [{kind, text, low?, high?, options?}]
  questions jsonb not null
);

insert into survey_templates (key, name, position, questions) values
('pulse', 'Pulse', 1, '[
  {"kind": "enps", "text": "How likely are you to recommend Lumen as a place to work?"},
  {"kind": "rating", "text": "How supported do you feel by your manager?", "low": "Not at all", "high": "Fully"},
  {"kind": "rating", "text": "How manageable was your workload?", "low": "Far too much", "high": "Just right"},
  {"kind": "multi", "text": "What got in the way of your work lately?", "options": ["Meetings", "Unclear priorities", "Waiting on others", "Tools and access", "Nothing really"]},
  {"kind": "comment", "text": "Anything else you want HR to know?"}
]'),
('engagement', 'Engagement', 2, '[
  {"kind": "enps", "text": "How likely are you to recommend Lumen as a place to work?"},
  {"kind": "rating", "text": "I know what is expected of me at work.", "low": "Disagree", "high": "Agree"},
  {"kind": "rating", "text": "I get to do what I do best most days.", "low": "Disagree", "high": "Agree"},
  {"kind": "rating", "text": "My work is recognised when I do it well.", "low": "Disagree", "high": "Agree"},
  {"kind": "rating", "text": "I see myself working here in a year.", "low": "Disagree", "high": "Agree"},
  {"kind": "comment", "text": "What one thing would make Lumen a better place to work?"}
]'),
('wellbeing', 'Wellbeing', 3, '[
  {"kind": "rating", "text": "How has your energy been at work lately?", "low": "Drained", "high": "Great"},
  {"kind": "rating", "text": "How well can you switch off after work?", "low": "Not at all", "high": "Easily"},
  {"kind": "single", "text": "How often did you work late in the last two weeks?", "options": ["Never", "Once or twice", "Most days", "Every day"]},
  {"kind": "rating", "text": "I feel comfortable asking for help when I need it.", "low": "Disagree", "high": "Agree"},
  {"kind": "comment", "text": "Is there anything we could do to help?"}
]'),
('manager', 'Manager feedback', 4, '[
  {"kind": "rating", "text": "My manager gives me useful feedback.", "low": "Disagree", "high": "Agree"},
  {"kind": "rating", "text": "My manager helps me grow.", "low": "Disagree", "high": "Agree"},
  {"kind": "rating", "text": "I can raise problems with my manager.", "low": "Disagree", "high": "Agree"},
  {"kind": "single", "text": "How often do you have a one-to-one with your manager?", "options": ["Weekly", "Every two weeks", "Monthly", "Rarely or never"]},
  {"kind": "comment", "text": "What should your manager start, stop or keep doing?"}
]'),
('joiner', 'New joiner', 5, '[
  {"kind": "rating", "text": "How well did your first weeks prepare you for the job?", "low": "Not at all", "high": "Very well"},
  {"kind": "rating", "text": "How easy was it to get the tools and access you needed?", "low": "Very hard", "high": "Very easy"},
  {"kind": "multi", "text": "What helped most?", "options": ["My buddy", "My manager", "The welcome page", "Documentation", "My team"]},
  {"kind": "comment", "text": "What would have made joining easier?"}
]');

insert into permissions (key, description) values
  ('survey.manage', 'Create pulse surveys and see their results');
insert into role_permissions (role_id, permission_id, scope)
select r.id, p.id, 'all'
from roles r cross join permissions p
where r.key in ('hr', 'ceo', 'admin') and p.key = 'survey.manage';
