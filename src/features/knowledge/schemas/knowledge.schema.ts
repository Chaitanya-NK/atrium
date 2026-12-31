import { z } from 'zod';
import {
  ANSWER_MAX,
  FILE_MAX_BYTES,
  FILE_TYPES,
  IMAGE_MAX_BYTES,
  IMAGE_TYPES,
  KB_KINDS,
  KB_SPACES,
  KB_STATES,
  NOTE_MAX,
  REVIEW_MONTHS,
  SEARCH_MAX,
  SUGGEST_TEXT_MAX,
  TITLE_MAX,
} from '../constants/knowledge.constants';

const Time = z.union([
  z.date().transform((d) => d.toISOString()),
  z.iso.datetime({ offset: true }),
]);
const Day = z.union([z.date().transform((d) => d.toISOString().slice(0, 10)), z.iso.date()]);
const AudienceKind = z.enum(['department', 'location', 'team']);
const Audience = z.array(z.object({ kind: AudienceKind, id: z.uuid(), name: z.string() }));
const FileItem = z.object({ id: z.uuid(), name: z.string(), size: z.number().int() });
export type KbFile = z.infer<typeof FileItem>;

// ---- What the browser gets ----

export const SpaceSchema = z.object({
  space: z.enum(KB_SPACES),
  articles: z.number().int(),
  faqs: z.number().int(),
  files: z.number().int(),
  canEdit: z.boolean(),
});
export type SpaceItem = z.infer<typeof SpaceSchema>;
export const SpacesSchema = z.object({ spaces: z.array(SpaceSchema) });

export const EntryItemSchema = z.object({
  id: z.uuid(),
  kind: z.enum(KB_KINDS),
  title: z.string(),
  answer: z.string().nullable(),
  state: z.enum(KB_STATES),
  hasDraft: z.boolean(),
  owner: z.string(),
  ownerId: z.uuid(),
  audienceAll: z.boolean(),
  audience: Audience,
  reviewMonths: z.number().int(),
  reviewedOn: z.iso.date().nullable(),
  reviewDue: z.iso.date().nullable(),
  helpful: z.number().int(),
  notHelpful: z.number().int(),
  reads: z.number().int(),
  files: z.number().int(),
  words: z.number().int(),
  updatedAt: z.iso.datetime({ offset: true }),
});
export type EntryItem = z.infer<typeof EntryItemSchema>;
export const EntriesSchema = z.object({ entries: z.array(EntryItemSchema) });

export const FeedItemSchema = z.object({
  id: z.uuid(),
  space: z.enum(KB_SPACES),
  kind: z.enum(KB_KINDS),
  title: z.string(),
  reads: z.number().int(),
  helpful: z.number().int(),
  votes: z.number().int(),
  publishedAt: z.iso.datetime({ offset: true }).nullable(),
  byName: z.string().nullable(),
});
export type FeedItem = z.infer<typeof FeedItemSchema>;
export const FeedSchema = z.object({ items: z.array(FeedItemSchema) });

export const EntrySchema = z.object({
  id: z.uuid(),
  space: z.enum(KB_SPACES),
  kind: z.enum(KB_KINDS),
  title: z.string(),
  body: z.string(),
  words: z.number().int(),
  owner: z.string(),
  version: z.number().int(),
  reviewedOn: z.iso.date().nullable(),
  reviewDue: z.iso.date().nullable(),
  published: z.boolean(),
  hasDraft: z.boolean(),
  canEdit: z.boolean(),
  policy: z.object({ id: z.uuid(), title: z.string() }).nullable(),
  files: z.array(FileItem),
  myVote: z.boolean().nullable(),
  helpful: z.number().int(),
  notHelpful: z.number().int(),
  audienceAll: z.boolean(),
  audience: Audience,
});
export type Entry = z.infer<typeof EntrySchema>;
export const EntryGetSchema = z.object({ entry: EntrySchema });

export const EditEntrySchema = z.object({
  id: z.uuid(),
  space: z.enum(KB_SPACES),
  kind: z.enum(KB_KINDS),
  title: z.string(),
  body: z.string(),
  published: z.boolean(),
  version: z.number().int(),
  policyId: z.uuid().nullable(),
  ownerId: z.uuid(),
  audienceAll: z.boolean(),
  audience: Audience,
  reviewMonths: z.number().int(),
  files: z.array(FileItem),
});
export type EditEntry = z.infer<typeof EditEntrySchema>;
export const EditGetSchema = z.object({ entry: EditEntrySchema });

export const VersionSchema = z.object({
  version: z.number().int(),
  title: z.string(),
  note: z.string(),
  byName: z.string(),
  publishedAt: z.iso.datetime({ offset: true }),
});
export type KbVersion = z.infer<typeof VersionSchema>;
export const VersionsSchema = z.object({ versions: z.array(VersionSchema) });

export const OptionSchema = z.object({ id: z.uuid(), name: z.string() });
export const OptionsSchema = z.object({ options: z.array(OptionSchema) });

export const SearchHitSchema = z.object({
  id: z.uuid(),
  space: z.enum(KB_SPACES),
  kind: z.enum(KB_KINDS),
  title: z.string(),
  /** Text around the match, with « » around the matched words. */
  snippet: z.string(),
});
export type SearchHit = z.infer<typeof SearchHitSchema>;
export const SearchResultsSchema = z.object({ hits: z.array(SearchHitSchema) });

// ---- What the browser sends ----

export const SearchQuerySchema = z.object({ q: z.string().trim().min(1).max(SEARCH_MAX) });
export const SuggestQuerySchema = z.object({
  team: z.enum(KB_SPACES),
  text: z.string().trim().min(1).max(SUGGEST_TEXT_MAX),
});

export const SpaceParamsSchema = z.object({ space: z.enum(KB_SPACES) });
export const IdParamsSchema = z.object({ id: z.uuid() });
export const IdSchema = z.object({ id: z.uuid() });
export const FeedQuerySchema = z.object({ which: z.enum(['popular', 'recent']).optional() });
export const VoteSchema = z.object({ id: z.uuid(), helpful: z.boolean().nullable() });
export const RestoreSchema = z.object({ id: z.uuid(), version: z.number().int().positive() });
export const FileUploadSchema = z.object({
  contentType: z.enum(FILE_TYPES),
  size: z.number().int().positive().max(FILE_MAX_BYTES),
});
export const ImageUploadSchema = z.object({
  space: z.enum(KB_SPACES),
  contentType: z.enum(IMAGE_TYPES),
  size: z.number().int().positive().max(IMAGE_MAX_BYTES),
});
export const ImageClaimSchema = z.object({ space: z.enum(KB_SPACES), uploadId: z.uuid() });
export const FilesAddSchema = z.object({
  id: z.uuid(),
  files: z
    .array(
      z.object({
        uploadId: z.uuid(),
        name: z.string().min(1).max(200),
        size: z.number().int().positive().max(FILE_MAX_BYTES),
      }),
    )
    .min(1)
    .max(10),
});
export type FilesAddInput = z.infer<typeof FilesAddSchema>;
export const UploadTargetSchema = z.object({
  uploadId: z.uuid(),
  url: z.string(),
  fields: z.record(z.string(), z.string()),
});

export interface EntryFormMessages {
  titleRequired: string;
  titleTooLong: string;
  answerRequired: string;
  answerTooLong: string;
  noteTooLong: string;
  audienceRequired: string;
}

export function createEntryFormSchema(m: EntryFormMessages) {
  return z
    .object({
      id: z.uuid().nullable(),
      space: z.enum(KB_SPACES),
      kind: z.enum(KB_KINDS),
      title: z.string().trim().min(1, m.titleRequired).max(TITLE_MAX, m.titleTooLong),
      /** An article's HTML (cleaned on the server), an FAQ's answer, or a file's description. */
      body: z.string().max(200_000),
      policyId: z.uuid().nullable(),
      ownerId: z.uuid().nullable(),
      audienceAll: z.boolean(),
      audience: z.array(z.object({ kind: AudienceKind, id: z.uuid() })).max(50),
      reviewMonths: z.enum(REVIEW_MONTHS.map(String) as [string, ...string[]]),
      note: z.string().trim().max(NOTE_MAX, m.noteTooLong),
    })
    .refine((v) => v.kind !== 'faq' || v.body.trim().length > 0, {
      path: ['body'],
      message: m.answerRequired,
    })
    .refine((v) => v.kind !== 'faq' || v.body.trim().length <= ANSWER_MAX, {
      path: ['body'],
      message: m.answerTooLong,
    })
    .refine((v) => v.audienceAll || v.audience.length > 0, {
      path: ['audience'],
      message: m.audienceRequired,
    });
}
export type EntryFormValues = z.infer<ReturnType<typeof createEntryFormSchema>>;
export const EntryServerSchema = z.object({
  values: createEntryFormSchema({
    titleRequired: 'title',
    titleTooLong: 'title',
    answerRequired: 'answer',
    answerTooLong: 'answer',
    noteTooLong: 'note',
    audienceRequired: 'audience',
  }),
  publish: z.boolean(),
});
export type EntrySaveInput = z.infer<typeof EntryServerSchema>;

// ---- What the database returns ----

export const SpaceRowSchema = z
  .object({
    space: z.enum(KB_SPACES),
    articles: z.number().int(),
    faqs: z.number().int(),
    files: z.number().int(),
    can_edit: z.boolean(),
  })
  .transform((r): SpaceItem => ({
    space: r.space,
    articles: r.articles,
    faqs: r.faqs,
    files: r.files,
    canEdit: r.can_edit,
  }));

export const EntryItemRowSchema = z
  .object({
    id: z.uuid(),
    kind: z.enum(KB_KINDS),
    title: z.string(),
    answer: z.string().nullable(),
    state: z.enum(KB_STATES),
    has_draft: z.boolean(),
    owner: z.string(),
    owner_id: z.uuid(),
    audience_all: z.boolean(),
    audience: Audience,
    review_months: z.number().int(),
    reviewed_on: Day.nullable(),
    review_due: Day.nullable(),
    helpful: z.number().int(),
    not_helpful: z.number().int(),
    reads: z.number().int(),
    files: z.number().int(),
    words: z.number().int(),
    updated_at: Time,
  })
  .transform((r): EntryItem => ({
    id: r.id,
    kind: r.kind,
    title: r.title,
    answer: r.answer,
    state: r.state,
    hasDraft: r.has_draft,
    owner: r.owner,
    ownerId: r.owner_id,
    audienceAll: r.audience_all,
    audience: r.audience,
    reviewMonths: r.review_months,
    reviewedOn: r.reviewed_on,
    reviewDue: r.review_due,
    helpful: r.helpful,
    notHelpful: r.not_helpful,
    reads: r.reads,
    files: r.files,
    words: r.words,
    updatedAt: r.updated_at,
  }));

export const FeedRowSchema = z
  .object({
    id: z.uuid(),
    space: z.enum(KB_SPACES),
    kind: z.enum(KB_KINDS),
    title: z.string(),
    reads: z.number().int(),
    helpful: z.number().int(),
    votes: z.number().int(),
    published_at: Time.nullable(),
    by_name: z.string().nullable(),
  })
  .transform((r): FeedItem => ({
    id: r.id,
    space: r.space,
    kind: r.kind,
    title: r.title,
    reads: r.reads,
    helpful: r.helpful,
    votes: r.votes,
    publishedAt: r.published_at,
    byName: r.by_name,
  }));

export const EntryRowSchema = z
  .object({
    id: z.uuid(),
    space: z.enum(KB_SPACES),
    kind: z.enum(KB_KINDS),
    title: z.string(),
    body: z.string(),
    words: z.number().int(),
    owner: z.string(),
    version: z.number().int(),
    reviewed_on: Day.nullable(),
    review_due: Day.nullable(),
    published: z.boolean(),
    has_draft: z.boolean(),
    can_edit: z.boolean(),
    policy_id: z.uuid().nullable(),
    policy_title: z.string().nullable(),
    files: z.array(FileItem),
    my_vote: z.boolean().nullable(),
    helpful: z.number().int(),
    not_helpful: z.number().int(),
    audience_all: z.boolean(),
    audience: Audience,
  })
  .transform((r): Entry => ({
    id: r.id,
    space: r.space,
    kind: r.kind,
    title: r.title,
    body: r.body,
    words: r.words,
    owner: r.owner,
    version: r.version,
    reviewedOn: r.reviewed_on,
    reviewDue: r.review_due,
    published: r.published,
    hasDraft: r.has_draft,
    canEdit: r.can_edit,
    policy: r.policy_id && r.policy_title ? { id: r.policy_id, title: r.policy_title } : null,
    files: r.files,
    myVote: r.my_vote,
    helpful: r.helpful,
    notHelpful: r.not_helpful,
    audienceAll: r.audience_all,
    audience: r.audience,
  }));

export const EditRowSchema = z
  .object({
    id: z.uuid(),
    space: z.enum(KB_SPACES),
    kind: z.enum(KB_KINDS),
    title: z.string(),
    body: z.string(),
    published: z.boolean(),
    version: z.number().int(),
    policy_id: z.uuid().nullable(),
    owner_id: z.uuid(),
    audience_all: z.boolean(),
    audience: Audience,
    review_months: z.number().int(),
    files: z.array(FileItem),
  })
  .transform((r): EditEntry => ({
    id: r.id,
    space: r.space,
    kind: r.kind,
    title: r.title,
    body: r.body,
    published: r.published,
    version: r.version,
    policyId: r.policy_id,
    ownerId: r.owner_id,
    audienceAll: r.audience_all,
    audience: r.audience,
    reviewMonths: r.review_months,
    files: r.files,
  }));

export const VersionRowSchema = z
  .object({
    version: z.number().int(),
    title: z.string(),
    note: z.string(),
    by_name: z.string(),
    published_at: Time,
  })
  .transform((r): KbVersion => ({
    version: r.version,
    title: r.title,
    note: r.note,
    byName: r.by_name,
    publishedAt: r.published_at,
  }));

export const OptionRowSchema = z
  .object({ id: z.uuid(), title: z.string().optional(), name: z.string().optional() })
  .transform((r) => ({ id: r.id, name: r.name ?? r.title ?? '' }));

export const SearchHitRowSchema = z
  .object({
    id: z.uuid(),
    space: z.enum(KB_SPACES),
    kind: z.enum(KB_KINDS),
    title: z.string(),
    snippet: z.string().nullable(),
  })
  .transform((r): SearchHit => ({
    id: r.id,
    space: r.space,
    kind: r.kind,
    title: r.title,
    snippet: (r.snippet ?? '').trim(),
  }));
