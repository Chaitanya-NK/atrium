import { z } from 'zod';
import {
  ANNOUNCEMENT_FILTERS,
  AUDIENCE_KINDS,
  BODY_MAX,
  TITLE_MAX,
} from '../constants/announcements.constants';

const Time = z.union([
  z.date().transform((d) => d.toISOString()),
  z.iso.datetime({ offset: true }),
]);
const Day = z.union([z.date().transform((d) => d.toISOString().slice(0, 10)), z.iso.date()]);

export const AudienceItemSchema = z.object({
  kind: z.enum(AUDIENCE_KINDS),
  id: z.uuid(),
  name: z.string(),
});
export type AudienceItem = z.infer<typeof AudienceItemSchema>;

export const AnnouncementSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  body: z.string(),
  author: z.string(),
  authorId: z.uuid(),
  publishAt: z.iso.datetime({ offset: true }),
  endsOn: z.iso.date().nullable(),
  pinned: z.boolean(),
  needsAck: z.boolean(),
  emailAll: z.boolean(),
  audienceAll: z.boolean(),
  audience: z.array(AudienceItemSchema),
  draft: z.boolean(),
  scheduled: z.boolean(),
  past: z.boolean(),
  forMe: z.boolean(),
  openedAt: z.iso.datetime({ offset: true }).nullable(),
  confirmedAt: z.iso.datetime({ offset: true }).nullable(),
  /** Managers only. */
  stats: z.object({ reach: z.number(), opened: z.number(), confirmed: z.number() }).nullable(),
});
export type Announcement = z.infer<typeof AnnouncementSchema>;
export const ListSchema = z.object({
  announcements: z.array(AnnouncementSchema),
  canManage: z.boolean(),
});

export const BannerSchema = z.object({
  banner: z
    .object({
      id: z.uuid(),
      title: z.string(),
      body: z.string(),
      author: z.string(),
      needsAck: z.boolean(),
    })
    .nullable(),
});
export type Banner = NonNullable<z.infer<typeof BannerSchema>['banner']>;

export const OptionSchema = z.object({
  kind: z.enum(AUDIENCE_KINDS),
  id: z.uuid(),
  name: z.string(),
  people: z.number().int(),
});
export type AudienceOption = z.infer<typeof OptionSchema>;
export const OptionsSchema = z.object({ options: z.array(OptionSchema) });
export const ReachSchema = z.object({ people: z.number().int() });

export const WaitingSchema = z.object({
  people: z.array(
    z.object({ id: z.uuid(), name: z.string(), department: z.string(), opened: z.boolean() }),
  ),
});
export type WaitingPerson = z.infer<typeof WaitingSchema>['people'][number];

// ---- What the browser sends ----

export const ListQuerySchema = z.object({ filter: z.enum(ANNOUNCEMENT_FILTERS).optional() });
export const ReachQuerySchema = z.object({
  /** "department:<uuid>,team:<uuid>"; empty: everyone. */
  groups: z.string().max(4000).optional(),
});
export const IdSchema = z.object({ id: z.uuid() });
export const IdParamsSchema = z.object({ id: z.uuid() });

export interface AnnouncementFormMessages {
  titleRequired: string;
  titleTooLong: string;
  bodyRequired: string;
  bodyTooLong: string;
  audienceRequired: string;
  publishAtRequired: string;
  endsBeforePublish: string;
}

/** Same rules in the browser (translated messages) and on the server. */
export function createAnnouncementFormSchema(m: AnnouncementFormMessages) {
  return z
    .object({
      id: z.uuid().nullable(),
      title: z.string().trim().min(1, m.titleRequired).max(TITLE_MAX, m.titleTooLong),
      body: z.string().trim().min(1, m.bodyRequired).max(BODY_MAX, m.bodyTooLong),
      audienceAll: z.boolean(),
      audience: z.array(z.object({ kind: z.enum(AUDIENCE_KINDS), id: z.uuid() })).max(50),
      /** Null: now. */
      publishAt: z.iso.datetime({ offset: true }).nullable(),
      later: z.boolean(),
      endsOn: z.iso.date().nullable(),
      pinned: z.boolean(),
      needsAck: z.boolean(),
      emailAll: z.boolean(),
      draft: z.boolean(),
    })
    .refine((v) => v.audienceAll || v.audience.length > 0, {
      path: ['audience'],
      message: m.audienceRequired,
    })
    .refine((v) => !v.later || v.publishAt !== null, {
      path: ['publishAt'],
      message: m.publishAtRequired,
    })
    .refine(
      (v) =>
        !v.endsOn ||
        v.endsOn >= (v.later && v.publishAt ? v.publishAt : new Date().toISOString()).slice(0, 10),
      { path: ['endsOn'], message: m.endsBeforePublish },
    );
}
export type AnnouncementFormValues = z.infer<ReturnType<typeof createAnnouncementFormSchema>>;
export const AnnouncementServerSchema = createAnnouncementFormSchema({
  titleRequired: 'title',
  titleTooLong: 'title',
  bodyRequired: 'body',
  bodyTooLong: 'body',
  audienceRequired: 'audience',
  publishAtRequired: 'publish',
  endsBeforePublish: 'ends',
});

// ---- What the database returns ----

export const AnnouncementRowSchema = z
  .object({
    id: z.uuid(),
    title: z.string(),
    body: z.string(),
    author: z.string(),
    author_id: z.uuid(),
    publish_at: Time,
    ends_on: Day.nullable(),
    pinned: z.boolean(),
    needs_ack: z.boolean(),
    email_all: z.boolean(),
    audience_all: z.boolean(),
    audience: z.array(AudienceItemSchema),
    draft: z.boolean(),
    scheduled: z.boolean(),
    past: z.boolean(),
    for_me: z.boolean(),
    opened_at: Time.nullable(),
    confirmed_at: Time.nullable(),
    reach: z.number().nullable(),
    opened: z.number().nullable(),
    confirmed: z.number().nullable(),
  })
  .transform((r): Announcement => ({
    id: r.id,
    title: r.title,
    body: r.body,
    author: r.author,
    authorId: r.author_id,
    publishAt: r.publish_at,
    endsOn: r.ends_on,
    pinned: r.pinned,
    needsAck: r.needs_ack,
    emailAll: r.email_all,
    audienceAll: r.audience_all,
    audience: r.audience,
    draft: r.draft,
    scheduled: r.scheduled,
    past: r.past,
    forMe: r.for_me,
    openedAt: r.opened_at,
    confirmedAt: r.confirmed_at,
    stats:
      r.reach === null
        ? null
        : { reach: r.reach, opened: r.opened ?? 0, confirmed: r.confirmed ?? 0 },
  }));

export const BannerRowSchema = z
  .object({
    id: z.uuid(),
    title: z.string(),
    body: z.string(),
    author: z.string(),
    needs_ack: z.boolean(),
  })
  .transform((r): Banner => ({
    id: r.id,
    title: r.title,
    body: r.body,
    author: r.author,
    needsAck: r.needs_ack,
  }));

export const WaitingRowSchema = z
  .object({ employee_id: z.uuid(), name: z.string(), department: z.string(), opened: z.boolean() })
  .transform((r): WaitingPerson => ({
    id: r.employee_id,
    name: r.name,
    department: r.department,
    opened: r.opened,
  }));
