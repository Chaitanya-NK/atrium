-- Things a person edits about themselves. Job data (title, manager, department) stays in
-- employees and is HR's to change; this table is the person's own.
create table employee_profiles (
  employee_id  uuid primary key references employees(id) on delete cascade,
  phone        text,
  share_phone  boolean not null default false,
  pronouns     text,
  bio          text,
  linkedin_url text,
  github_url   text,
  x_url        text,
  website_url  text,
  updated_at   timestamptz not null default now(),

  constraint profile_phone_format    check (phone ~ '^\+?[0-9 ()-]{7,20}$'),
  constraint profile_pronouns_length check (char_length(pronouns) <= 30),
  constraint profile_bio_length      check (char_length(bio) <= 500),
  constraint profile_linkedin_url    check (linkedin_url ~ '^https://(www\.)?linkedin\.com/' and char_length(linkedin_url) <= 200),
  constraint profile_github_url      check (github_url ~ '^https://(www\.)?github\.com/' and char_length(github_url) <= 200),
  constraint profile_x_url           check (x_url ~ '^https://(www\.)?(x|twitter)\.com/' and char_length(x_url) <= 200),
  constraint profile_website_url     check (website_url ~ '^https://[^/\s]+\.[^/\s]+' and char_length(website_url) <= 200)
);

create trigger employee_profiles_set_updated_at
  before update on employee_profiles
  for each row execute function set_updated_at();