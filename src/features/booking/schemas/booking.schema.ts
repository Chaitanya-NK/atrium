import { z } from 'zod';
import {
  BOOKING_STATUSES,
  DESK_PARTS,
  SPACE_STATES,
  WEEKDAYS,
} from '../constants/booking.constants';

const Day = z.union([z.date().transform((d) => d.toISOString().slice(0, 10)), z.iso.date()]);
const Time = z.union([
  z.date().transform((d) => d.toISOString()),
  z.iso.datetime({ offset: true }),
]);
const Kind = z.enum(['desk', 'room']);

// ---- What the browser gets ----

export const OfficeSchema = z.object({
  locationId: z.uuid(),
  name: z.string(),
  mine: z.boolean(),
  floors: z.array(
    z.object({ id: z.uuid(), name: z.string(), width: z.number().int(), height: z.number().int() }),
  ),
});
export type Office = z.infer<typeof OfficeSchema>;
export const OfficesSchema = z.object({ offices: z.array(OfficeSchema) });

const SpaceBooking = z.object({
  part: z.enum(DESK_PARTS),
  mine: z.boolean(),
  near: z.boolean(),
  name: z.string().nullable(),
  initials: z.string().nullable(),
});
export type SpaceBooking = z.infer<typeof SpaceBooking>;

export const SpaceSchema = z.object({
  id: z.uuid(),
  kind: Kind,
  name: z.string(),
  area: z.string(),
  x: z.number().int(),
  y: z.number().int(),
  w: z.number().int(),
  h: z.number().int(),
  capacity: z.number().int().nullable(),
  features: z.array(z.string()),
  team: z.string().nullable(),
  state: z.enum(SPACE_STATES),
  reason: z.string().nullable(),
  bookings: z.array(SpaceBooking),
  myBookingId: z.uuid().nullable(),
  myPart: z.enum(DESK_PARTS).nullable(),
});
export type Space = z.infer<typeof SpaceSchema>;
export const FloorSchema = z.object({ spaces: z.array(SpaceSchema) });

export const WhoSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  desk: z.string(),
  floor: z.string(),
  part: z.enum(DESK_PARTS),
  sameTeam: z.boolean(),
});
export type Who = z.infer<typeof WhoSchema>;
export const WhosInSchema = z.object({ people: z.array(WhoSchema), total: z.number().int() });

export const MyBookingSchema = z.object({
  id: z.uuid(),
  kind: Kind,
  space: z.string(),
  floor: z.string(),
  office: z.string(),
  day: z.iso.date(),
  part: z.enum(DESK_PARTS).nullable(),
  startsMin: z.number().int().nullable(),
  endsMin: z.number().int().nullable(),
  title: z.string().nullable(),
  status: z.enum(BOOKING_STATUSES),
  checkedInAt: z.iso.datetime({ offset: true }).nullable(),
  seriesId: z.uuid().nullable(),
  weekdays: z.array(z.number().int()).nullable(),
  /** The company's time of day it must be checked in by, 'HH:MM'. */
  deadline: z.string(),
  canCheckIn: z.boolean(),
});
export type MyBooking = z.infer<typeof MyBookingSchema>;
export const MineSchema = z.object({ bookings: z.array(MyBookingSchema) });

export const BookResultSchema = z.object({
  booked: z.array(z.iso.date()),
  skipped: z.array(z.object({ day: z.iso.date(), why: z.string() })),
});
export type BookResult = z.infer<typeof BookResultSchema>;

// ---- What the browser sends ----

export const IdParamsSchema = z.object({ id: z.uuid() });
export const DayQuerySchema = z.object({ day: z.iso.date() });
export const BookDeskSchema = z
  .object({
    spaceId: z.uuid(),
    day: z.iso.date(),
    part: z.enum(DESK_PARTS),
    weekdays: z
      .array(z.union(WEEKDAYS.map((d) => z.literal(d))))
      .max(5)
      .nullable(),
    until: z.iso.date().nullable(),
  })
  .refine((v) => !v.weekdays?.length || v.until !== null, { path: ['until'] });
export type BookDeskInput = z.infer<typeof BookDeskSchema>;
export const IdSchema = z.object({ id: z.uuid() });
export const CancelSchema = z.object({ id: z.uuid(), series: z.boolean() });

// ---- What the database returns ----

export const OfficeRowSchema = z
  .object({
    location_id: z.uuid(),
    name: z.string(),
    mine: z.boolean().nullable(),
    floors: OfficeSchema.shape.floors,
  })
  .transform((r): Office => ({
    locationId: r.location_id,
    name: r.name,
    mine: r.mine ?? false,
    floors: r.floors,
  }));

export const SpaceRowSchema = z
  .object({
    id: z.uuid(),
    kind: Kind,
    name: z.string(),
    area: z.string(),
    x: z.number().int(),
    y: z.number().int(),
    w: z.number().int(),
    h: z.number().int(),
    capacity: z.number().int().nullable(),
    features: z.array(z.string()),
    team: z.string().nullable(),
    state: z.enum(SPACE_STATES),
    reason: z.string().nullable(),
    bookings: z.array(SpaceBooking),
    my_booking_id: z.uuid().nullable(),
    my_part: z.enum(DESK_PARTS).nullable(),
  })
  .transform((r): Space => ({
    id: r.id,
    kind: r.kind,
    name: r.name,
    area: r.area,
    x: r.x,
    y: r.y,
    w: r.w,
    h: r.h,
    capacity: r.capacity,
    features: r.features,
    team: r.team,
    state: r.state,
    reason: r.reason,
    bookings: r.bookings,
    myBookingId: r.my_booking_id,
    myPart: r.my_part,
  }));

export const WhoRowSchema = z.object({
  employee_id: z.uuid(),
  name: z.string(),
  desk: z.string(),
  floor: z.string(),
  part: z.enum(DESK_PARTS),
  same_team: z.boolean(),
});

export const MyBookingRowSchema = z
  .object({
    id: z.uuid(),
    kind: Kind,
    space: z.string(),
    floor: z.string(),
    office: z.string(),
    day: Day,
    part: z.enum(DESK_PARTS).nullable(),
    starts_min: z.number().int().nullable(),
    ends_min: z.number().int().nullable(),
    title: z.string().nullable(),
    status: z.enum(BOOKING_STATUSES),
    checked_in_at: Time.nullable(),
    series_id: z.uuid().nullable(),
    weekdays: z.array(z.number().int()).nullable(),
    deadline: z.string(),
    can_check_in: z.boolean(),
  })
  .transform((r): MyBooking => ({
    id: r.id,
    kind: r.kind,
    space: r.space,
    floor: r.floor,
    office: r.office,
    day: r.day,
    part: r.part,
    startsMin: r.starts_min,
    endsMin: r.ends_min,
    title: r.title,
    status: r.status,
    checkedInAt: r.checked_in_at,
    seriesId: r.series_id,
    weekdays: r.weekdays,
    deadline: r.deadline,
    canCheckIn: r.can_check_in,
  }));
