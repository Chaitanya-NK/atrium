import 'server-only';
import { z } from 'zod';
import { callFn } from '@/server/db/call';

/**
 * Releases bookings that weren't checked in in time and sends check-in reminders. Also runs
 * whenever someone opens a booking page, which is what keeps it timely during the day.
 */
export async function runBookingRelease(): Promise<number> {
  const [row] = await callFn(
    'job_booking_run',
    [null],
    z.object({ released: z.number().int(), reminded: z.number().int() }),
  );
  return (row?.released ?? 0) + (row?.reminded ?? 0);
}
