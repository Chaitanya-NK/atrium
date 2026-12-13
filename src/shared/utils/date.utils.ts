/** Time zone used when displaying date-only values (birthdays, join dates, leave days). */
export const DATE_ONLY_TIME_ZONE = 'UTC';

/** Turns a 'YYYY-MM-DD' string into a Date at midnight UTC, so it never shifts a day. */
export function parseDateOnly(value: string): Date {
  return new Date(`${value}T00:00:00Z`);
}
