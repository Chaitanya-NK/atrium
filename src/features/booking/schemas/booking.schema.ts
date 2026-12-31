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

export const RoomBookingSchema = z.object({
  /** Only for one's own bookings. */
  id: z.uuid().nullable(),
  from: z.number().int(),
  to: z.number().int(),
  mine: z.boolean(),
  checkedIn: z.boolean(),
  title: z.string().nullable(),
  name: z.string().nullable(),
});
export type RoomBooking = z.infer<typeof RoomBookingSchema>;
export const RoomSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  floor: z.string(),
  area: z.string(),
  capacity: z.number().int().nullable(),
  features: z.array(z.string()),
  team: z.string().nullable(),
  reason: z.string().nullable(),
  bookings: z.array(RoomBookingSchema),
});
export type Room = z.infer<typeof RoomSchema>;
export const RoomsSchema = z.object({ rooms: z.array(RoomSchema) });

export const SetupOfficeSchema = OfficeSchema.pick({ locationId: true, name: true, floors: true });
export type SetupOffice = z.infer<typeof SetupOfficeSchema>;
export const SetupOfficesSchema = z.object({ offices: z.array(SetupOfficeSchema) });

export const BlockSchema = z.object({
  id: z.uuid(),
  from: z.iso.date(),
  to: z.iso.date(),
  reason: z.string(),
});
export type Block = z.infer<typeof BlockSchema>;
export const SetupSpaceSchema = z.object({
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
  teamId: z.uuid().nullable(),
  blocks: z.array(BlockSchema),
  /** Live bookings from today on. */
  upcoming: z.number().int(),
});
export type SetupSpace = z.infer<typeof SetupSpaceSchema>;
export const TeamOptionSchema = z.object({ id: z.uuid(), name: z.string() });
export const SetupFloorSchema = z.object({
  spaces: z.array(SetupSpaceSchema),
  teams: z.array(TeamOptionSchema),
});
export const BlockPreviewSchema = z.object({ affected: z.number().int() });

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
export const BookRoomSchema = z.object({
  spaceId: z.uuid(),
  day: z.iso.date(),
  from: z.number().int().min(0).max(1440),
  to: z.number().int().min(0).max(1440),
  title: z.string().trim().min(1).max(120),
  until: z.iso.date().nullable(),
});
export type BookRoomInput = z.infer<typeof BookRoomSchema>;
export const FloorSaveSchema = z.object({
  id: z.uuid().nullable(),
  locationId: z.uuid(),
  name: z.string().trim().min(1).max(60),
  width: z.number().int().min(10).max(200),
  height: z.number().int().min(10).max(200),
});
export type FloorSaveInput = z.infer<typeof FloorSaveSchema>;
export const SpaceSaveSchema = z.object({
  id: z.uuid().nullable(),
  floorId: z.uuid(),
  kind: Kind,
  name: z.string().trim().min(1).max(40),
  area: z.string().trim().max(60),
  x: z.number().int().min(0),
  y: z.number().int().min(0),
  w: z.number().int().min(1).max(60),
  h: z.number().int().min(1).max(60),
  capacity: z.number().int().min(1).max(200).nullable(),
  features: z.array(z.string().max(40)).max(12),
  teamId: z.uuid().nullable(),
});
export type SpaceSaveInput = z.infer<typeof SpaceSaveSchema>;
export const BlockAddSchema = z
  .object({
    spaceId: z.uuid(),
    from: z.iso.date(),
    to: z.iso.date(),
    reason: z.string().trim().max(200),
  })
  .refine((v) => v.to >= v.from, { path: ['to'] });
export type BlockAddInput = z.infer<typeof BlockAddSchema>;
export const RangeQuerySchema = z.object({ from: z.iso.date(), to: z.iso.date() });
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

export const RoomRowSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  floor: z.string(),
  area: z.string(),
  capacity: z.number().int().nullable(),
  features: z.array(z.string()),
  team: z.string().nullable(),
  reason: z.string().nullable(),
  bookings: z.array(RoomBookingSchema),
});

export const SetupOfficeRowSchema = z
  .object({ location_id: z.uuid(), name: z.string(), floors: OfficeSchema.shape.floors })
  .transform((r): SetupOffice => ({ locationId: r.location_id, name: r.name, floors: r.floors }));

export const SetupSpaceRowSchema = z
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
    team_id: z.uuid().nullable(),
    blocks: z.array(BlockSchema),
    upcoming: z.number().int(),
  })
  .transform((r): SetupSpace => ({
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
    teamId: r.team_id,
    blocks: r.blocks,
    upcoming: r.upcoming,
  }));
