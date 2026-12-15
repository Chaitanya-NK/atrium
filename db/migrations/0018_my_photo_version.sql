-- 0018: "me" knows my photo version, so my own avatar updates everywhere at once

-- profile_get_mine gains photo_version (and drops columns nothing reads): new return type.
drop function if exists profile_get_mine(uuid);

-- Dropped in 0014, but its file lingered and every migrate re-created it. The file no longer has it.
drop function if exists profile_update_mine(uuid, text, boolean, text, text, text, text, text, text);
