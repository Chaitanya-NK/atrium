import { z } from 'zod';
import { CalendarEntryKind, CalendarLeaveStatus } from '../enums/calendar.enums';

export const CalendarQuerySchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100),
});

export const CalendarEntrySchema = z.object({
  id: z.uuid(),
  kind: z.enum(CalendarEntryKind),
  title: z.string(),
  start: z.iso.date(),
  end: z.iso.date(),
  status: z.enum(CalendarLeaveStatus).nullable(),
});
export type CalendarEntry = z.infer<typeof CalendarEntrySchema>;

export const CalendarRowSchema = z
  .object({
    id: z.uuid(),
    kind: z.enum(CalendarEntryKind),
    title: z.string(),
    start_date: z.iso.date(),
    end_date: z.iso.date(),
    status: z.enum(CalendarLeaveStatus).nullable(),
  })
  .transform((r) => ({
    id: r.id,
    kind: r.kind,
    title: r.title,
    start: r.start_date,
    end: r.end_date,
    status: r.status,
  }));
