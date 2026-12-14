/** Time zone used when displaying date-only values (birthdays, join dates, leave days). */
export const DATE_ONLY_TIME_ZONE = 'UTC';

/** Turns a 'YYYY-MM-DD' string into a Date at midnight UTC, so it never shifts a day. */
export function parseDateOnly(value: string): Date {
  return new Date(`${value}T00:00:00Z`);
}

/** Today's date as 'YYYY-MM-DD' in the given time zone. */
export function todayIn(timeZone: string, now: Date = new Date()): string {
  // The 'en-CA' locale formats dates as YYYY-MM-DD, exactly the shape we store.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/** The current year in the given time zone. */
export function currentYearIn(timeZone: string, now: Date = new Date()): number {
  return Number(todayIn(timeZone, now).slice(0, 4));
}
