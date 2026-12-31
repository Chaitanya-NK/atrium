import { z } from 'zod';
import {
  ABOUT_MAX,
  EVENT_ANSWERS,
  EVENT_MODES,
  EVENT_WHEN,
  NOTE_MAX,
  TITLE_MAX,
} from '../constants/events.constants';

const Time = z.union([
  z.date().transform((d) => d.toISOString()),
  z.iso.datetime({ offset: true }),
]);
const Day = z.union([z.date().transform((d) => d.toISOString().slice(0, 10)), z.iso.date()]);
const AudienceKind = z.enum(['department', 'location', 'team']);

export const EventSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  about: z.string(),
  startsAt: z.iso.datetime({ offset: true }),
  endsAt: z.iso.datetime({ offset: true }),
  replyBy: z.iso.date().nullable(),
  mode: z.enum(EVENT_MODES),
  locationId: z.uuid().nullable(),
  location: z.string().nullable(),
  venue: z.string().nullable(),
  meetingUrl: z.string().nullable(),
  capacity: z.number().int().nullable(),
  audienceAll: z.boolean(),
  audience: z.array(z.object({ kind: AudienceKind, id: z.uuid(), name: z.string() })),
  emailAll: z.boolean(),
  organiser: z.string(),
  organiserId: z.uuid(),
  cancelled: z.boolean(),
  photosMomentId: z.uuid().nullable(),
  forMe: z.boolean(),
  myAnswer: z.enum(EVENT_ANSWERS).nullable(),
  myNote: z.string().nullable(),
  myPlace: z.number().int().nullable(),
  hasPlace: z.boolean().nullable(),
  going: z.number().int(),
  maybe: z.number().int(),
  waiting: z.number().int(),
});
export type EventItem = z.infer<typeof EventSchema>;
export const ListSchema = z.object({ events: z.array(EventSchema), canManage: z.boolean() });

export const GoingSchema = z.object({
  people: z.array(z.object({ id: z.uuid(), name: z.string() })),
});

export const AttendeeSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  department: z.string(),
  answer: z.enum(EVENT_ANSWERS),
  note: z.string().nullable(),
  hasPlace: z.boolean().nullable(),
  place: z.number().int().nullable(),
});
export type Attendee = z.infer<typeof AttendeeSchema>;
export const AttendeesSchema = z.object({ attendees: z.array(AttendeeSchema) });

export const PhotoPostSchema = z.object({
  id: z.uuid(),
  author: z.string(),
  body: z.string(),
  photos: z.number().int(),
  createdAt: z.iso.datetime({ offset: true }),
});
export const PhotoPostsSchema = z.object({ posts: z.array(PhotoPostSchema) });

// ---- What the browser sends ----

export const ListQuerySchema = z.object({ when: z.enum(EVENT_WHEN).optional() });
export const IdParamsSchema = z.object({ id: z.uuid() });
export const IdSchema = z.object({ id: z.uuid() });
export const AnswerSchema = z.object({
  id: z.uuid(),
  answer: z.enum(EVENT_ANSWERS),
  note: z.string().trim().max(NOTE_MAX).nullable(),
});
export type AnswerInput = z.infer<typeof AnswerSchema>;
export const LinkPhotosSchema = z.object({ id: z.uuid(), momentId: z.uuid().nullable() });
export type LinkPhotosInput = z.infer<typeof LinkPhotosSchema>;

export interface EventFormMessages {
  titleRequired: string;
  titleTooLong: string;
  aboutTooLong: string;
  startRequired: string;
  endsBeforeStart: string;
  replyAfterStart: string;
  officeRequired: string;
  linkRequired: string;
  capacityInvalid: string;
  audienceRequired: string;
}

export function createEventFormSchema(m: EventFormMessages) {
  return z
    .object({
      id: z.uuid().nullable(),
      title: z.string().trim().min(1, m.titleRequired).max(TITLE_MAX, m.titleTooLong),
      about: z.string().trim().max(ABOUT_MAX, m.aboutTooLong),
      startsAt: z.iso.datetime({ offset: true, error: m.startRequired }),
      endsAt: z.iso.datetime({ offset: true, error: m.startRequired }),
      replyBy: z.iso.date().nullable(),
      mode: z.enum(EVENT_MODES),
      locationId: z.uuid().nullable(),
      venue: z.string().trim().max(200),
      meetingUrl: z.string().trim().max(500),
      /** Empty: no limit. */
      capacity: z
        .string()
        .trim()
        .regex(/^\d{0,5}$/, m.capacityInvalid)
        .refine((v) => v === '' || Number(v) >= 1, m.capacityInvalid),
      audienceAll: z.boolean(),
      audience: z.array(z.object({ kind: AudienceKind, id: z.uuid() })).max(50),
      emailAll: z.boolean(),
    })
    .refine((v) => v.endsAt > v.startsAt, { path: ['endsAt'], message: m.endsBeforeStart })
    .refine((v) => !v.replyBy || v.replyBy <= v.startsAt.slice(0, 10), {
      path: ['replyBy'],
      message: m.replyAfterStart,
    })
    .refine((v) => v.mode === 'online' || v.locationId !== null, {
      path: ['locationId'],
      message: m.officeRequired,
    })
    .refine((v) => v.mode === 'in_person' || /^https:\/\/\S+$/.test(v.meetingUrl), {
      path: ['meetingUrl'],
      message: m.linkRequired,
    })
    .refine((v) => v.audienceAll || v.audience.length > 0, {
      path: ['audience'],
      message: m.audienceRequired,
    });
}
export type EventFormValues = z.infer<ReturnType<typeof createEventFormSchema>>;
export const EventServerSchema = createEventFormSchema({
  titleRequired: 'title',
  titleTooLong: 'title',
  aboutTooLong: 'about',
  startRequired: 'start',
  endsBeforeStart: 'end',
  replyAfterStart: 'reply',
  officeRequired: 'office',
  linkRequired: 'link',
  capacityInvalid: 'capacity',
  audienceRequired: 'audience',
});

// ---- What the database returns ----

export const EventRowSchema = z
  .object({
    id: z.uuid(),
    title: z.string(),
    about: z.string(),
    starts_at: Time,
    ends_at: Time,
    reply_by: Day.nullable(),
    mode: z.enum(EVENT_MODES),
    location_id: z.uuid().nullable(),
    location: z.string().nullable(),
    venue: z.string().nullable(),
    meeting_url: z.string().nullable(),
    capacity: z.number().int().nullable(),
    audience_all: z.boolean(),
    audience: z.array(z.object({ kind: AudienceKind, id: z.uuid(), name: z.string() })),
    email_all: z.boolean(),
    organiser: z.string(),
    organiser_id: z.uuid(),
    cancelled: z.boolean(),
    photos_moment_id: z.uuid().nullable(),
    for_me: z.boolean(),
    my_answer: z.enum(EVENT_ANSWERS).nullable(),
    my_note: z.string().nullable(),
    my_place: z.number().int().nullable(),
    has_place: z.boolean().nullable(),
    going: z.number().int(),
    maybe: z.number().int(),
    waiting: z.number().int(),
  })
  .transform((r): EventItem => ({
    id: r.id,
    title: r.title,
    about: r.about,
    startsAt: r.starts_at,
    endsAt: r.ends_at,
    replyBy: r.reply_by,
    mode: r.mode,
    locationId: r.location_id,
    location: r.location,
    venue: r.venue,
    meetingUrl: r.meeting_url,
    capacity: r.capacity,
    audienceAll: r.audience_all,
    audience: r.audience,
    emailAll: r.email_all,
    organiser: r.organiser,
    organiserId: r.organiser_id,
    cancelled: r.cancelled,
    photosMomentId: r.photos_moment_id,
    forMe: r.for_me,
    myAnswer: r.my_answer,
    myNote: r.my_note,
    myPlace: r.my_place,
    hasPlace: r.has_place,
    going: r.going,
    maybe: r.maybe,
    waiting: r.waiting,
  }));

export const AttendeeRowSchema = z
  .object({
    employee_id: z.uuid(),
    name: z.string(),
    department: z.string(),
    answer: z.enum(EVENT_ANSWERS),
    note: z.string().nullable(),
    has_place: z.boolean().nullable(),
    place: z.number().int().nullable(),
  })
  .transform((r): Attendee => ({
    id: r.employee_id,
    name: r.name,
    department: r.department,
    answer: r.answer,
    note: r.note,
    hasPlace: r.has_place,
    place: r.place,
  }));

export const GoingRowSchema = z
  .object({ employee_id: z.uuid(), name: z.string() })
  .transform((r) => ({ id: r.employee_id, name: r.name }));

export const PhotoPostRowSchema = z
  .object({
    moment_id: z.uuid(),
    author: z.string(),
    body: z.string(),
    photos: z.number().int(),
    created_at: Time,
  })
  .transform((r) => ({
    id: r.moment_id,
    author: r.author,
    body: r.body,
    photos: r.photos,
    createdAt: r.created_at,
  }));

export const IcsRowSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  about: z.string(),
  starts_at: z.date(),
  ends_at: z.date(),
  place: z.string().nullable(),
  meeting_url: z.string().nullable(),
  organiser: z.string(),
  cancelled: z.boolean(),
  updated_at: z.date(),
});
