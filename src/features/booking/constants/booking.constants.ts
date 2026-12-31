import { RoleKey } from '@/shared/enums/role-key.enum';

export const DESK_PARTS = ['day', 'am', 'pm'] as const;
export type DeskPart = (typeof DESK_PARTS)[number];
export const SPACE_STATES = [
  'free',
  'partly',
  'taken',
  'mine',
  'blocked',
  'holiday',
  'weekend',
  'team_only',
] as const;
export type SpaceState = (typeof SPACE_STATES)[number];
export const BOOKING_STATUSES = ['booked', 'checked_in', 'released', 'cancelled'] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];
export const WEEKDAYS = [1, 2, 3, 4, 5] as const;

/** How far ahead a single booking can be made. Keep in step with bk_book_desk. */
export const BOOK_AHEAD_DAYS = 14;
/** How far a repeating booking can run. */
export const SERIES_MAX_DAYS = 92;
/** Working days shown in the day strip. */
export const DAY_STRIP = 10;

export const BOOK_RULES = [
  'not_found',
  'invalid_part',
  'out_of_range',
  'too_late',
  'weekend',
  'holiday',
  'blocked',
  'team_only',
  'taken',
  'already_booked',
  'invalid_weekdays',
  'invalid_until',
  'nothing_free',
] as const;
export const BOOKING_RULES = ['not_found', 'released', 'not_yet', 'over'] as const;
export const ROOM_RULES = [
  'not_found',
  'invalid_time',
  'invalid_title',
  'out_of_range',
  'too_late',
  'weekend',
  'holiday',
  'blocked',
  'team_only',
  'taken',
  'invalid_until',
  'nothing_free',
] as const;
export const SETUP_RULES = [
  'not_found',
  'invalid_name',
  'invalid_size',
  'invalid_details',
  'invalid_capacity',
  'invalid_dates',
  'too_small',
  'not_empty',
  'name_taken',
  'out_of_bounds',
  'overlap',
] as const;

/** Who sees the floor setup. A friendly gate: the real one is booking.manage in SQL. */
export const BOOKING_MANAGE_ROLES: readonly RoleKey[] = [RoleKey.Facilities, RoleKey.Admin];

/** The meeting-room day, in minutes from midnight. Keep in step with bk_book_room. */
export const ROOM_DAY_START = 8 * 60;
export const ROOM_DAY_END = 20 * 60;
export const ROOM_STEP = 15;
export const ROOM_SIZES = [0, 2, 4, 8] as const;

/** What a desk or room can have; a free text list in the database. */
export const DESK_FEATURES = ['Monitor', 'Standing desk', 'Dock', 'Window'] as const;
export const ROOM_FEATURES = ['Screen', 'Video call kit', 'Whiteboard', 'Phone booth'] as const;
/** New spaces' size on the plan, in grid cells. */
export const NEW_SPACE = { desk: { w: 3, h: 3 }, room: { w: 8, h: 5, capacity: 4 } } as const;

export const BOOKING_ENDPOINTS = {
  offices: '/api/v1/booking/offices',
  floor: (floorId: string) => `/api/v1/booking/floors/${floorId}`,
  whosIn: (locationId: string) => `/api/v1/booking/offices/${locationId}/whos-in`,
  mine: '/api/v1/booking/mine',
  rooms: (locationId: string) => `/api/v1/booking/offices/${locationId}/rooms`,
  setup: '/api/v1/booking/setup',
  setupFloor: (floorId: string) => `/api/v1/booking/setup/floors/${floorId}`,
  blockPreview: (spaceId: string) => `/api/v1/booking/setup/spaces/${spaceId}/block-preview`,
} as const;

export const bookingKeys = {
  all: ['booking'] as const,
  offices: () => [...bookingKeys.all, 'offices'] as const,
  floor: (floorId: string, day: string) => [...bookingKeys.all, 'floor', floorId, day] as const,
  whosIn: (locationId: string, day: string) =>
    [...bookingKeys.all, 'whos-in', locationId, day] as const,
  mine: () => [...bookingKeys.all, 'mine'] as const,
  rooms: (locationId: string, day: string) =>
    [...bookingKeys.all, 'rooms', locationId, day] as const,
  setup: () => [...bookingKeys.all, 'setup'] as const,
  setupFloor: (floorId: string) => [...bookingKeys.all, 'setup', floorId] as const,
  blockPreview: (spaceId: string, from: string, to: string) =>
    [...bookingKeys.all, 'block-preview', spaceId, from, to] as const,
};
