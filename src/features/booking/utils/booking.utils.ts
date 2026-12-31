import { addDaysToDateOnly, parseDateOnly } from '@/shared/utils/date.utils';
import type { DeskPart } from '../constants/booking.constants';
import type { SpaceBooking } from '../schemas/booking.schema';

/** ISO weekday of a 'YYYY-MM-DD': 1 Monday … 7 Sunday. */
export function isoWeekday(day: string): number {
  return ((parseDateOnly(day).getUTCDay() + 6) % 7) + 1;
}

/** The next `count` weekdays (Monday to Friday), starting with `from` if it is one. */
export function workdays(from: string, count: number): string[] {
  const out: string[] = [];
  let d = from;
  while (out.length < count) {
    if (isoWeekday(d) <= 5) out.push(d);
    d = addDaysToDateOnly(d, 1);
  }
  return out;
}

/** Which halves of a desk's day are still free, given its bookings. */
export function freeParts(bookings: readonly Pick<SpaceBooking, 'part'>[]): DeskPart[] {
  const am = bookings.some((b) => b.part === 'am' || b.part === 'day');
  const pm = bookings.some((b) => b.part === 'pm' || b.part === 'day');
  if (am && pm) return [];
  if (am) return ['pm'];
  if (pm) return ['am'];
  return ['day', 'am', 'pm'];
}

/** Minutes from midnight as 'HH:MM'. */
export function minutesToTime(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

/** A minute of the meeting-room day snapped down to the step, kept inside the day. */
export function snapMinute(minute: number, start: number, end: number, step: number): number {
  const snapped = Math.floor(minute / step) * step;
  return Math.min(Math.max(snapped, start), end);
}

/** Whether [from, to) overlaps any of the bookings. */
export function overlapsAny(
  from: number,
  to: number,
  bookings: readonly { from: number; to: number }[],
): boolean {
  return bookings.some((b) => b.from < to && from < b.to);
}

/**
 * A sensible meeting from a click at `start`: an hour, cut short by the next meeting or the end
 * of the day. Null when `start` is inside a meeting.
 */
export function slotFrom(
  start: number,
  bookings: readonly { from: number; to: number }[],
  end: number,
  length = 60,
): { from: number; to: number } | null {
  if (bookings.some((b) => b.from <= start && start < b.to)) return null;
  const next = Math.min(end, ...bookings.filter((b) => b.from > start).map((b) => b.from));
  const to = Math.min(start + length, next);
  return to > start ? { from: start, to } : null;
}

/** Times from `start` to `end` every `step` minutes. */
export function timeOptions(start: number, end: number, step: number): number[] {
  const out: number[] = [];
  for (let m = start; m <= end; m += step) out.push(m);
  return out;
}

/** Minutes since midnight of a moment, on the clock of a time zone. */
export function minuteOfDayIn(moment: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone,
  }).formatToParts(moment);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return get('hour') * 60 + get('minute');
}
