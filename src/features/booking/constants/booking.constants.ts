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

export const BOOKING_ENDPOINTS = {
  offices: '/api/v1/booking/offices',
  floor: (floorId: string) => `/api/v1/booking/floors/${floorId}`,
  whosIn: (locationId: string) => `/api/v1/booking/offices/${locationId}/whos-in`,
  mine: '/api/v1/booking/mine',
} as const;

export const bookingKeys = {
  all: ['booking'] as const,
  offices: () => [...bookingKeys.all, 'offices'] as const,
  floor: (floorId: string, day: string) => [...bookingKeys.all, 'floor', floorId, day] as const,
  whosIn: (locationId: string, day: string) =>
    [...bookingKeys.all, 'whos-in', locationId, day] as const,
  mine: () => [...bookingKeys.all, 'mine'] as const,
};
