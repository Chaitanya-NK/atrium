-- 0016: birthday on the profile (day and month only, never the year)

-- people_get_profile_details gains a column: drop it so the functions step can re-create it.
drop function if exists people_get_profile_details(uuid, uuid);

-- Dropped in 0014, but its file lingered and every migrate re-created it. The file is gone now.
drop function if exists people_get_profile_about(uuid, uuid);
