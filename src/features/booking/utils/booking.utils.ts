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
