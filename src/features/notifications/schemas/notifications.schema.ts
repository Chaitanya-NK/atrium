import { z } from 'zod';
import { NotificationKind } from '../enums/notifications.enums';

const Time = z.union([
  z.date().transform((d) => d.toISOString()),
  z.iso.datetime({ offset: true }),
]);

export const NotificationSchema = z.object({
  id: z.uuid(),
  kind: z.enum(NotificationKind),
  type: z.string(),
  lead: z.string(),
  bold: z.string(),
  rest: z.string(),
  link: z.string().nullable(),
  /** Still waiting on you. */
  needsAction: z.boolean(),
  read: z.boolean(),
  createdAt: z.iso.datetime({ offset: true }),
});
export type Notification = z.infer<typeof NotificationSchema>;

export const ListSchema = z.object({
  items: z.array(NotificationSchema),
  /** Pass as `before` for the next page; null at the end. */
  next: z.iso.datetime({ offset: true }).nullable(),
});
export type NotificationList = z.infer<typeof ListSchema>;

export const CountsSchema = z.object({ unread: z.number().int(), needs: z.number().int() });

export const PrefSchema = z.object({
  kind: z.enum(NotificationKind),
  email: z.boolean(),
  locked: z.boolean(),
});
export type Pref = z.infer<typeof PrefSchema>;
export const PrefsSchema = z.object({ prefs: z.array(PrefSchema) });

// ---- What the browser sends ----

export const ListQuerySchema = z.object({
  filter: z
    .string()
    .regex(/^[a-z]+$/)
    .max(20)
    .optional(),
  before: z.iso.datetime({ offset: true }).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  /** The bell: what's waiting on you first, no paging. */
  bell: z.enum(['1']).optional(),
});

export const MarkReadSchema = z.object({ ids: z.array(z.uuid()).max(200).nullable() });
export type MarkReadInput = z.infer<typeof MarkReadSchema>;
export const DismissSchema = z.object({ ids: z.array(z.uuid()).min(1).max(200) });
export type DismissInput = z.infer<typeof DismissSchema>;
export const SavePrefSchema = z.object({ kind: z.enum(NotificationKind), email: z.boolean() });
export type SavePrefInput = z.infer<typeof SavePrefSchema>;

// ---- What the database returns ----

export const NotificationRowSchema = z
  .object({
    id: z.uuid(),
    kind: z.enum(NotificationKind),
    type: z.string(),
    lead: z.string(),
    bold: z.string(),
    rest: z.string(),
    link: z.string().nullable(),
    needs_action: z.boolean(),
    read: z.boolean(),
    created_at: Time,
  })
  .transform((r): Notification => ({
    id: r.id,
    kind: r.kind,
    type: r.type,
    lead: r.lead,
    bold: r.bold,
    rest: r.rest,
    link: r.link,
    needsAction: r.needs_action,
    read: r.read,
    createdAt: r.created_at,
  }));
export const CountsRowSchema = CountsSchema;
export const PrefRowSchema = PrefSchema;
