import 'server-only';
import { z } from 'zod';
import { callFn, execFn } from '@/server/db/call';
import {
  BookResultSchema,
  MyBookingRowSchema,
  OfficeRowSchema,
  SpaceRowSchema,
  WhoRowSchema,
  type BookDeskInput,
} from '../schemas/booking.schema';

export const bookingRepository = {
  async offices(actorId: string) {
    return { offices: await callFn('bk_offices', [actorId], OfficeRowSchema) };
  },
  async floor(actorId: string, floorId: string, day: string) {
    return { spaces: await callFn('bk_floor', [actorId, floorId, day], SpaceRowSchema) };
  },
  async whosIn(actorId: string, locationId: string, day: string) {
    const rows = await callFn('bk_whos_in', [actorId, locationId, day], WhoRowSchema);
    const [total] = await callFn(
      'bk_whos_in_total',
      [actorId, locationId, day],
      z.object({ total: z.number().int() }),
    );
    return {
      people: rows.map((r) => ({
        id: r.employee_id,
        name: r.name,
        desk: r.desk,
        floor: r.floor,
        part: r.part,
        sameTeam: r.same_team,
      })),
      total: total?.total ?? 0,
    };
  },
  async mine(actorId: string) {
    return { bookings: await callFn('bk_mine', [actorId], MyBookingRowSchema) };
  },
  async bookDesk(actorId: string, v: BookDeskInput) {
    const [row] = await callFn(
      'bk_book_desk',
      [
        actorId,
        v.spaceId,
        v.day,
        v.part,
        v.weekdays?.length ? v.weekdays.map(String) : null,
        v.until,
      ],
      z.object({ result: BookResultSchema }),
    );
    if (!row) throw new Error('bk_book_desk returned no row');
    return row.result;
  },
  checkIn: (actorId: string, id: string) => execFn('bk_check_in', [actorId, id]),
  async cancel(actorId: string, id: string, series: boolean) {
    const [row] = await callFn(
      'bk_cancel',
      [actorId, id, series],
      z.object({ cancelled: z.number().int() }),
    );
    return { cancelled: row?.cancelled ?? 0 };
  },
};
