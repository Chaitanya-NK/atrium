-- 0015: profile photo + "Ask me about"

alter table employee_profiles
  add column photo_upload_id uuid references uploads(id) on delete set null,
  add column photo_version   integer not null default 0,
  add column ask_me_about    text[]  not null default '{}',
  add constraint profile_ask_me_about_count check (cardinality(ask_me_about) <= 8);

-- One upload can be the photo of one profile only.
create unique index employee_profiles_photo_upload_idx
  on employee_profiles (photo_upload_id) where photo_upload_id is not null;

-- people_get_profile_details gains two columns. A return type can't change in place, so drop it first.
drop function if exists people_get_profile_details(uuid, uuid);