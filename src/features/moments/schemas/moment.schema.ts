import { z } from 'zod';
import { MOMENT_MAX_LENGTH } from '../constants/moments.constants';

export const MomentSchema = z.object({
  id: z.uuid(),
  authorEmployeeId: z.uuid(),
  authorName: z.string(),
  authorTitle: z.string(),
  body: z.string(),
  createdAt: z.iso.datetime(),
  likeCount: z.number().int(),
  likedByMe: z.boolean(),
  isMine: z.boolean(),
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
  .object({ before: z.iso.datetime().optional(), beforeId: z.uuid().optional() })
  .refine((q) => (q.before === undefined) === (q.beforeId === undefined), {
    message: 'before and beforeId go together',
  });

export const CreateMomentSchema = z.object({
  body: z
    .string()
    .max(MOMENT_MAX_LENGTH)
    .refine((value) => value.trim().length > 0),
});
export type CreateMomentInput = z.infer<typeof CreateMomentSchema>;

export const MomentIdSchema = z.object({ momentId: z.uuid() });
export type MomentIdInput = z.infer<typeof MomentIdSchema>;

// ---- DB rows ----

export const MomentRowSchema = z
  .object({
    id: z.uuid(),
    author_employee_id: z.uuid(),
    author_name: z.string(),
    author_title: z.string(),
    body: z.string(),
    created_at: z.iso.datetime(),
    like_count: z.number().int(),
    liked_by_me: z.boolean(),
    is_mine: z.boolean(),
  })
  .transform((r) => ({
    id: r.id,
    authorEmployeeId: r.author_employee_id,
    authorName: r.author_name,
    authorTitle: r.author_title,
    body: r.body,
    createdAt: r.created_at,
    likeCount: r.like_count,
    likedByMe: r.liked_by_me,
    isMine: r.is_mine,
  }));

export const CreatedMomentRowSchema = z.object({ id: z.uuid() });

export const LikeResultRowSchema = z
  .object({ liked: z.boolean(), like_count: z.number().int() })
  .transform((r) => ({ liked: r.liked, likeCount: r.like_count }));
