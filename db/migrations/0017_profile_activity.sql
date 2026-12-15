-- 0017: a person's moments, for the Activity tab and the Recent moments card

-- "Everything this person posted, gave or received", newest first.
create index moments_author_idx on moments (author_id, created_at desc, id desc);
create index moments_kudos_to_idx on moments (kudos_to, created_at desc, id desc)
  where kudos_to is not null;

-- The profile page now gets reports from people_get_profile_overview.
drop function if exists people_list_reports(uuid, uuid);
