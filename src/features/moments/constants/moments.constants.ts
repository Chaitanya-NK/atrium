import { MomentFeedFilter } from '../enums/moment.enums';

/** Must match the check constraint and moment_create in SQL. */
export const MOMENT_MAX_LENGTH = 2000;
export const MOMENT_PAGE_SIZE = 10;

export const MOMENT_LIKE_RULES = ['not_found'] as const;
export const MOMENT_DELETE_RULES = ['not_found'] as const;

export const MOMENT_MAX_TAGS = 10;
/** Same shape as the moment_topics check constraint. */
export const MOMENT_TOPIC_PATTERN = /^[a-z0-9_]{1,40}$/;

export const MOMENT_ENDPOINTS = {
  feed: '/api/v1/moments',
  rail: '/api/v1/moments/rail',
  values: '/api/v1/moments/values',
} as const;

export const momentKeys = {
  all: ['moments'] as const,
  feeds: () => [...momentKeys.all, 'feed'] as const,
  feed: (filter: MomentFeedFilter, topic: string | null) =>
    [...momentKeys.feeds(), filter, topic] as const,
  rail: () => [...momentKeys.all, 'rail'] as const,
  values: () => [...momentKeys.all, 'values'] as const,
};

export const MOMENT_CREATE_RULES = [
  'invalid_kind',
  'invalid_kudos_recipient',
  'invalid_kudos_value',
  'empty_body',
  'too_long',
  'too_many_images',
  'too_many_tags',
  'invalid_tag',
  'invalid_upload',
] as const;

export const MOMENT_MAX_IMAGES = 4;
export const MOMENT_IMAGE_MAX_MB = 5;
export const MOMENT_IMAGE_MAX_BYTES = MOMENT_IMAGE_MAX_MB * 1024 * 1024;
export const MOMENT_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const MOMENT_IMAGE_EXTENSIONS = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
} as const satisfies Record<(typeof MOMENT_IMAGE_TYPES)[number], string>;
export const MOMENT_STORAGE_PREFIX = 'moments';

export const MOMENT_UPLOAD_RULES = ['too_many_pending'] as const;

export const MOMENT_FEED_TABS = [
  MomentFeedFilter.Everyone,
  MomentFeedFilter.MyTeams,
  MomentFeedFilter.Kudos,
  MomentFeedFilter.Announcements,
] as const;

/** URL search params for the feed: /moments?tab=kudos&topic=launch */
export const MOMENT_PARAMS = { tab: 'tab', topic: 'topic' } as const;

/** A #topic inside post text. Mirrors moment_extract_topics in SQL. */
export const MOMENT_TOPIC_IN_TEXT = /((?<=^|\s)#[A-Za-z0-9_]{1,40})/g;
