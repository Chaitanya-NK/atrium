import { CropAspect, MomentFeedFilter } from '../enums/moment.enums';

/** Must match the check constraint and moment_create in SQL. */
export const MOMENT_MAX_LENGTH = 2000;
export const MOMENT_PAGE_SIZE = 10;

export const MOMENT_LIKE_RULES = ['not_found'] as const;
export const MOMENT_DELETE_RULES = ['not_found'] as const;
export const CELEBRATION_WISH_RULES = [
  'invalid_kind',
  'own_celebration',
  'not_celebrating',
] as const;

export const MOMENT_MAX_TAGS = 10;
/** Same shape as the moment_topics check constraint. */
export const MOMENT_TOPIC_PATTERN = /^[a-z0-9_]{1,40}$/;

export const MOMENT_ENDPOINTS = {
  feed: '/api/v1/moments',
  rail: '/api/v1/moments/rail',
  composer: '/api/v1/moments/composer',
  detail: (id: string) => `/api/v1/moments/${id}`,
  comments: (id: string) => `/api/v1/moments/${id}/comments`,
} as const;

export const momentKeys = {
  all: ['moments'] as const,
  feeds: () => [...momentKeys.all, 'feed'] as const,
  feed: (filter: MomentFeedFilter, topic: string | null) =>
    [...momentKeys.feeds(), filter, topic] as const,
  rail: () => [...momentKeys.all, 'rail'] as const,
  composer: () => [...momentKeys.all, 'composer'] as const,
  details: () => [...momentKeys.all, 'detail'] as const,
  detail: (id: string) => [...momentKeys.details(), id] as const,
  comments: (id: string) => [...momentKeys.all, 'comments', id] as const,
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
export const MOMENT_PARAMS = {
  tab: 'tab',
  topic: 'topic',
  /** ?compose=kudos&to=<employee id> opens the composer as kudos. ROUTES.giveKudos builds it. */
  compose: 'compose',
  to: 'to',
} as const;

/** A #topic inside post text. Mirrors moment_extract_topics in SQL. */
export const MOMENT_TOPIC_IN_TEXT = /((?<=^|\s)#[A-Za-z0-9_]{1,40})/g;

export const CROP_ASPECTS = [
  CropAspect.Original,
  CropAspect.Square,
  CropAspect.Landscape,
  CropAspect.Wide,
] as const;
export const CROP_ASPECT_RATIOS = {
  [CropAspect.Square]: 1,
  [CropAspect.Landscape]: 4 / 3,
  [CropAspect.Wide]: 16 / 9,
} as const;

/** Must match the check constraint and moment_add_comment in SQL. */
export const MOMENT_COMMENT_MAX_LENGTH = 1000;
/** How many other posts "More from #topic" shows. */
export const MORE_FROM_TOPIC_COUNT = 3;

export const COMMENT_CREATE_RULES = ['not_found', 'empty_comment', 'too_long'] as const;
export const COMMENT_DELETE_RULES = ['not_found'] as const;
