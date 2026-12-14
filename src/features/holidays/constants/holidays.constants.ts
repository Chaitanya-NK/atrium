import { CalendarEntryKind, CalendarLeaveStatus } from '../enums/calendar.enums';

export const HOLIDAY_ENDPOINTS = {
  calendar: '/api/v1/holidays/calendar',
} as const;

export const holidayKeys = {
  all: ['holidays'] as const,
  calendar: (year: number) => [...holidayKeys.all, 'calendar', year] as const,
};

/** How many years the calendar loads, starting from the current one. */
export const CALENDAR_YEARS_LOADED = 2;

export const CALENDAR_COLORS = {
  [CalendarEntryKind.Holiday]: 'var(--kn-accent)',
  [CalendarLeaveStatus.Approved]: 'var(--kn-success, oklch(0.72 0.17 150))',
  [CalendarLeaveStatus.Pending]: 'var(--kn-warning, oklch(0.8 0.16 80))',
} as const;
