import { z } from 'zod';
import {
  MOMENT_IMAGE_MAX_BYTES,
  MOMENT_IMAGE_TYPES,
  MOMENT_MAX_IMAGES,
  MOMENT_MAX_LENGTH,
  MOMENT_MAX_TAGS,
  MOMENT_TOPIC_PATTERN,
  MOMENT_COMMENT_MAX_LENGTH,
} from '../constants/moments.constants';
import { CelebrationKind, MomentFeedFilter, MomentKind } from '../enums/moment.enums';

// ---- What the app uses ----

const PersonRefSchema = z.object({ id: z.uuid(), name: z.string() });

export const MomentSchema = z.object({
  id: z.uuid(),
  kind: z.enum(MomentKind),
  authorEmployeeId: z.uuid(),
  authorName: z.string(),
  authorTitle: z.string(),
  departmentName: z.string(),
  locationName: z.string(),
  body: z.string(),
  createdAt: z.iso.datetime(),
  likeCount: z.number().int(),
  likedByMe: z.boolean(),
  likedBy: z.array(z.string()),
  isMine: z.boolean(),
  images: z.array(z.url()),
  topics: z.array(z.string()),
  tagged: z.array(PersonRefSchema),
  kudos: z.object({ to: PersonRefSchema, value: z.string() }).nullable(),
  commentCount: z.number().int(),
});
export type Moment = z.infer<typeof MomentSchema>;

export const MomentCursorSchema = z.object({ createdAt: z.iso.datetime(), id: z.uuid() });
export type MomentCursor = z.infer<typeof MomentCursorSchema>;

export const MomentFeedPageSchema = z.object({
  items: z.array(MomentSchema),
  nextCursor: MomentCursorSchema.nullable(),
});
export type MomentFeedPage = z.infer<typeof MomentFeedPageSchema>;

export const FeedQuerySchema = z
  .object({
    filter: z.enum(MomentFeedFilter).default(MomentFeedFilter.Everyone),
    topic: z.string().regex(MOMENT_TOPIC_PATTERN).optional(),
    before: z.iso.datetime().optional(),
    beforeId: z.uuid().optional(),
  })
  .refine((q) => (q.before === undefined) === (q.beforeId === undefined), {
    message: 'before and beforeId go together',
  });

/** The composer form: only the text. Photos, tags and kudos are tracked separately. */
export const MomentBodySchema = z.object({ body: z.string().max(MOMENT_MAX_LENGTH) });
export type MomentBodyInput = z.infer<typeof MomentBodySchema>;

/** What the create action receives. */
export const CreateMomentSchema = z
  .object({
    kind: z.enum(MomentKind),
    body: z.string().max(MOMENT_MAX_LENGTH),
    uploadIds: z.array(z.uuid()).max(MOMENT_MAX_IMAGES),
    taggedIds: z.array(z.uuid()).max(MOMENT_MAX_TAGS),
    kudosToId: z.uuid().nullable(),
    kudosValue: z.string().nullable(),
  })
  .refine((v) => v.body.trim().length > 0 || v.uploadIds.length > 0)
  .refine((v) => (v.kind === MomentKind.Kudos) === (v.kudosToId !== null && v.kudosValue !== null));
export type CreateMomentInput = z.infer<typeof CreateMomentSchema>;

export const MomentIdSchema = z.object({ momentId: z.uuid() });
export type MomentIdInput = z.infer<typeof MomentIdSchema>;

export const MomentImageTypeSchema = z.enum(MOMENT_IMAGE_TYPES);
export type MomentImageType = z.infer<typeof MomentImageTypeSchema>;

export const RequestUploadSchema = z.object({
  contentType: MomentImageTypeSchema,
  size: z.number().int().positive().max(MOMENT_IMAGE_MAX_BYTES),
});
export type RequestUploadInput = z.infer<typeof RequestUploadSchema>;

export const MomentUploadTargetSchema = z.object({
  uploadId: z.uuid(),
  url: z.url(),
  fields: z.record(z.string(), z.string()),
});
export type MomentUploadTarget = z.infer<typeof MomentUploadTargetSchema>;

export const CelebrationSchema = z.object({
  kind: z.enum(CelebrationKind),
  employeeId: z.uuid(),
  name: z.string(),
  title: z.string(),
  years: z.number().int().nullable(),
  onDate: z.iso.date(),
  isMe: z.boolean(),
  wishCount: z.number().int(),
  wishedByMe: z.boolean(),
  wishers: z.array(PersonRefSchema),
});
export type Celebration = z.infer<typeof CelebrationSchema>;

export const WishInputSchema = z.object({ employeeId: z.uuid(), kind: z.enum(CelebrationKind) });
export type WishInput = z.infer<typeof WishInputSchema>;

export const TrendingTopicSchema = z.object({ topic: z.string(), postCount: z.number().int() });
export type TrendingTopic = z.infer<typeof TrendingTopicSchema>;

export const MomentRailSchema = z.object({
  celebrations: z.array(CelebrationSchema),
  trending: z.array(TrendingTopicSchema),
});
export type MomentRail = z.infer<typeof MomentRailSchema>;

export const CompanyValueSchema = z.object({ key: z.string(), name: z.string() });
export type CompanyValue = z.infer<typeof CompanyValueSchema>;

// ---- What the database returns ----

export const MomentRowSchema = z
  .object({
    id: z.uuid(),
    kind: z.enum(MomentKind),
    author_employee_id: z.uuid(),
    author_name: z.string(),
    author_title: z.string(),
    department_name: z.string(),
    location_name: z.string(),
    body: z.string(),
    created_at: z.iso.datetime(),
    like_count: z.number().int(),
    liked_by_me: z.boolean(),
    liked_by: z.array(z.string()),
    is_mine: z.boolean(),
    image_keys: z.array(z.string()),
    topics: z.array(z.string()),
    tagged: z.array(PersonRefSchema),
    kudos_to_id: z.uuid().nullable(),
    kudos_to_name: z.string().nullable(),
    kudos_value: z.string().nullable(),
    comment_count: z.number().int(),
  })
  .transform((r) => ({
    id: r.id,
    kind: r.kind,
    authorEmployeeId: r.author_employee_id,
    authorName: r.author_name,
    authorTitle: r.author_title,
    departmentName: r.department_name,
    locationName: r.location_name,
    body: r.body,
    createdAt: r.created_at,
    likeCount: r.like_count,
    likedByMe: r.liked_by_me,
    likedBy: r.liked_by,
    isMine: r.is_mine,
    imageKeys: r.image_keys,
    topics: r.topics,
    tagged: r.tagged,
    kudos:
      r.kudos_to_id && r.kudos_to_name && r.kudos_value
        ? { to: { id: r.kudos_to_id, name: r.kudos_to_name }, value: r.kudos_value }
        : null,
    commentCount: r.comment_count,
  }));

export const CelebrationRowSchema = z
  .object({
    kind: z.enum(CelebrationKind),
    employee_id: z.uuid(),
    name: z.string(),
    title: z.string(),
    years: z.number().int().nullable(),
    on_date: z.iso.date(),
    is_me: z.boolean(),
    wish_count: z.number().int(),
    wished_by_me: z.boolean(),
    wishers: z.array(PersonRefSchema),
  })
  .transform((r) => ({
    kind: r.kind,
    employeeId: r.employee_id,
    name: r.name,
    title: r.title,
    years: r.years,
    onDate: r.on_date,
    isMe: r.is_me,
    wishCount: r.wish_count,
    wishedByMe: r.wished_by_me,
    wishers: r.wishers,
  }));

export const WishResultRowSchema = z
  .object({ wished: z.boolean(), wish_count: z.number().int() })
  .transform((r) => ({ wished: r.wished, wishCount: r.wish_count }));

export const TrendingRowSchema = z
  .object({ topic: z.string(), post_count: z.number().int() })
  .transform((r) => ({ topic: r.topic, postCount: r.post_count }));

export const IdRowSchema = z.object({ id: z.uuid() });
export const DeletedKeyRowSchema = z.object({ storage_key: z.string() });

export const LikeResultRowSchema = z
  .object({ liked: z.boolean(), like_count: z.number().int() })
  .transform((r) => ({ liked: r.liked, likeCount: r.like_count }));

export const ComposerOptionsSchema = z.object({
  me: PersonRefSchema,
  canAnnounce: z.boolean(),
  values: z.array(CompanyValueSchema),
});
export type ComposerOptions = z.infer<typeof ComposerOptionsSchema>;

export const ComposerRowSchema = z
  .object({ employee_id: z.uuid(), name: z.string(), can_announce: z.boolean() })
  .transform((r) => ({ employeeId: r.employee_id, name: r.name, canAnnounce: r.can_announce }));

export const MomentIdParamsSchema = z.object({ id: z.uuid() });

export const CommentSchema = z.object({
  id: z.uuid(),
  authorEmployeeId: z.uuid(),
  authorName: z.string(),
  body: z.string(),
  createdAt: z.iso.datetime(),
  isMine: z.boolean(),
});
export type MomentComment = z.infer<typeof CommentSchema>;

export const CommentBodySchema = z.object({
  body: z
    .string()
    .max(MOMENT_COMMENT_MAX_LENGTH)
    .refine((v) => v.trim().length > 0),
});
export type CommentBodyInput = z.infer<typeof CommentBodySchema>;

export const CreateCommentSchema = CommentBodySchema.extend({ momentId: z.uuid() });
export type CreateCommentInput = z.infer<typeof CreateCommentSchema>;

export const CommentIdSchema = z.object({ commentId: z.uuid() });

export const CommentRowSchema = z
  .object({
    id: z.uuid(),
    author_employee_id: z.uuid(),
    author_name: z.string(),
    body: z.string(),
    created_at: z.iso.datetime(),
    is_mine: z.boolean(),
  })
  .transform((r) => ({
    id: r.id,
    authorEmployeeId: r.author_employee_id,
    authorName: r.author_name,
    body: r.body,
    createdAt: r.created_at,
    isMine: r.is_mine,
  }));
