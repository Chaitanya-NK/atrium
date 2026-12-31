import 'server-only';
import { z } from 'zod';
import { callFn, execFn, jsonArg } from '@/server/db/call';
import {
  BookResultSchema,
  MyBookingRowSchema,
  OfficeRowSchema,
  RoomRowSchema,
  SetupOfficeRowSchema,
  SetupSpaceRowSchema,
  TeamOptionSchema,
  SpaceRowSchema,
  WhoRowSchema,
  type BlockAddInput,
  type BookDeskInput,
  type BookRoomInput,
  type FloorSaveInput,
  type SpaceSaveInput,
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
  async rooms(actorId: string, locationId: string, day: string) {
    return { rooms: await callFn('bk_rooms', [actorId, locationId, day], RoomRowSchema) };
  },
  async bookRoom(actorId: string, v: BookRoomInput) {
    const [row] = await callFn(
      'bk_book_room',
      [actorId, v.spaceId, v.day, v.from, v.to, v.title, v.until],
      z.object({ result: BookResultSchema }),
    );
    if (!row) throw new Error('bk_book_room returned no row');
    return row.result;
  },

  // ---- Setup (booking.manage) ----
  async setupOffices(actorId: string) {
    return { offices: await callFn('bk_setup_offices', [actorId], SetupOfficeRowSchema) };
  },
  async setupFloor(actorId: string, floorId: string) {
    const [spaces, teams] = await Promise.all([
      callFn('bk_setup_floor', [actorId, floorId], SetupSpaceRowSchema),
      callFn('bk_team_options', [actorId], TeamOptionSchema),
    ]);
    return { spaces, teams };
  },
  async saveFloor(actorId: string, v: FloorSaveInput) {
    const [row] = await callFn(
      'bk_floor_save',
      [actorId, v.id, v.locationId, v.name, v.width, v.height],
      z.object({ id: z.uuid() }),
    );
    if (!row) throw new Error('bk_floor_save returned no row');
    return { id: row.id };
  },
  deleteFloor: (actorId: string, id: string) => execFn('bk_floor_delete', [actorId, id]),
  async saveSpace(actorId: string, v: SpaceSaveInput) {
    const [row] = await callFn(
      'bk_space_save',
      [actorId, jsonArg(v)],
      z.object({ result: z.object({ id: z.uuid(), cancelled: z.number().int() }) }),
    );
    if (!row) throw new Error('bk_space_save returned no row');
    return row.result;
  },
  async removeSpace(actorId: string, id: string) {
    const [row] = await callFn(
      'bk_space_remove',
      [actorId, id],
      z.object({ cancelled: z.number().int() }),
    );
    return { cancelled: row?.cancelled ?? 0 };
  },
  async blockPreview(actorId: string, spaceId: string, from: string, to: string) {
    const [row] = await callFn(
      'bk_block_preview',
      [actorId, spaceId, from, to],
      z.object({ affected: z.number().int() }),
    );
    return { affected: row?.affected ?? 0 };
  },
  async addBlock(actorId: string, v: BlockAddInput) {
    const [row] = await callFn(
      'bk_block_add',
      [actorId, v.spaceId, v.from, v.to, v.reason],
      z.object({ cancelled: z.number().int() }),
    );
    return { cancelled: row?.cancelled ?? 0 };
  },
  removeBlock: (actorId: string, id: string) => execFn('bk_block_remove', [actorId, id]),
};
