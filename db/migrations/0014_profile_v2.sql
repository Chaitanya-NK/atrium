-- Offices know their time zone, for "9:54 AM local time" on profiles.
alter table locations add column time_zone text not null default 'Asia/Kolkata';

create type chat_app as enum ('slack', 'teams', 'google_chat', 'mattermost');

alter table employee_profiles
  add column preferred_name     text,
  add column home_city          text,
  add column desk               text,
  add column chat_app           chat_app,
  add column chat_handle        text,
  add column meeting_url        text,
  add column about_md           text,
  add column responsibilities_md text,
  add column projects_md        text,
  add constraint profile_preferred_name_length check (char_length(preferred_name) <= 40),
  add constraint profile_home_city_length      check (char_length(home_city) <= 60),
  add constraint profile_desk_length           check (char_length(desk) <= 40),
  add constraint profile_chat_handle_length    check (char_length(chat_handle) <= 60),
  add constraint profile_chat_pair             check ((chat_app is null) = (chat_handle is null)),
  add constraint profile_meeting_url           check (meeting_url ~ '^https://[^/\s]+\.[^/\s]+' and char_length(meeting_url) <= 200),
  add constraint profile_about_length          check (char_length(about_md) <= 5000),
  add constraint profile_responsibilities_length check (char_length(responsibilities_md) <= 3000),
  add constraint profile_projects_length       check (char_length(projects_md) <= 3000);

-- `bio` becomes a short headline under the title. Longer bios move into About first,
-- so the stricter rule can't fail on data that already exists.
update employee_profiles set about_md = bio, bio = null where char_length(bio) > 160;
alter table employee_profiles drop constraint profile_bio_length;
alter table employee_profiles add constraint profile_bio_length check (char_length(bio) <= 160);

-- A shared skills catalogue: "React", "react" and "REACT" are one skill.
create table skills (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 1 and 40),
  created_by uuid references employees(id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index skills_name_ci_idx on skills (lower(name));

create table employee_skills (
  employee_id uuid not null references employees(id) on delete cascade,
  skill_id    uuid not null references skills(id) on delete cascade,
  level       smallint not null check (level between 1 and 4),
  primary key (employee_id, skill_id)
);
create index employee_skills_skill_idx on employee_skills (skill_id);

-- Replaced by the section-based functions below.
drop function if exists profile_update_mine(uuid, text, boolean, text, text, text, text, text, text);
drop function if exists people_get_profile_about(uuid, uuid);