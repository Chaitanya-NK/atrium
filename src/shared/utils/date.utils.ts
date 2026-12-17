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

const pad = (n: number) => String(n).padStart(2, '0');

/** A local calendar Date (from a date picker) as 'YYYY-MM-DD'. */
export function toDateOnly(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** 'YYYY-MM-DD' as a local calendar Date (for a date picker). */
export function fromDateOnly(value: string): Date {
  const [year = 0, month = 1, day = 1] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

/**
 * 'YYYY-MM-DD' → Date at LOCAL midnight.
 * Only for components that read local date parts (getDate/getMonth), like Kinetic's MonthCalendar.
 * For formatting with Intl, keep using parseDateOnly + DATE_ONLY_TIME_ZONE.
 */
export function localDateFromDateOnly(value: string): Date {
  return new Date(
    Number(value.slice(0, 4)),
    Number(value.slice(5, 7)) - 1,
    Number(value.slice(8, 10)),
  );
}

/** 'YYYY-MM-DD' plus n days, as 'YYYY-MM-DD'. Pure calendar arithmetic, no time zones involved. */
export function addDaysToDateOnly(value: string, days: number): string {
  const date = parseDateOnly(value);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Whole years from one 'YYYY-MM-DD' to another, like an age: the anniversary must have passed. */
export function fullYearsBetween(from: string, to: string): number {
  const years = Number(to.slice(0, 4)) - Number(from.slice(0, 4));
  // 'MM-DD' strings compare correctly as text.
  return to.slice(5) < from.slice(5) ? years - 1 : years;
}

/** 'MM-DD', e.g. a birthday without its year. */
export const MONTH_DAY_PATTERN = /^\d{2}-\d{2}$/;

/**
 * 'MM-DD' → a UTC Date in the leap year 2000, so 02-29 stays valid.
 * Format it with timeZone: DATE_ONLY_TIME_ZONE and only day and month.
 */
export function parseMonthDay(value: string): Date {
  return new Date(Date.UTC(2000, Number(value.slice(0, 2)) - 1, Number(value.slice(3, 5))));
}

/** "15 Dec 2026, 4:29 pm IST": an exact moment, for emails. */
export function formatDateTimeLong(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
    timeZoneName: 'short',
  }).format(date);
}

/** "Tue, 5 Jan 2027": a 'YYYY-MM-DD' day, for emails. */
export function formatDateOnlyLong(value: string): string {
  // en-GB: same day-month order as en-IN, without en-IN's comma before the year.
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: DATE_ONLY_TIME_ZONE,
  }).format(parseDateOnly(value));
}

/** 'YYYY-MM' */
export const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

/** A 'YYYY-MM' month as its first and last day ('YYYY-MM-DD') and how many days it has. */
export function monthRange(month: string): { from: string; to: string; days: number } {
  const [year, mon] = month.split('-').map(Number) as [number, number];
  const days = new Date(Date.UTC(year, mon, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${String(days).padStart(2, '0')}`, days };
}

/** The month before or after a 'YYYY-MM' month, by delta months. */
export function shiftMonth(month: string, delta: number): string {
  const [year, mon] = month.split('-').map(Number) as [number, number];
  const d = new Date(Date.UTC(year, mon - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}
