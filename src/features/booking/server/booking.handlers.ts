import 'server-only';
import { createHandler } from '@/server/http/handler';
import { DayQuerySchema, IdParamsSchema, RangeQuerySchema } from '../schemas/booking.schema';
import { bookingRepository } from './booking.repository';

export const officesHandler = createHandler({
  run: ({ session }) => bookingRepository.offices(session.userId),
});

export const floorHandler = createHandler({
  params: IdParamsSchema,
  query: DayQuerySchema,
  run: ({ session, params, query }) =>
    bookingRepository.floor(session.userId, params.id, query.day),
});

export const whosInHandler = createHandler({
  params: IdParamsSchema,
  query: DayQuerySchema,
  run: ({ session, params, query }) =>
    bookingRepository.whosIn(session.userId, params.id, query.day),
});

export const mineHandler = createHandler({
  run: ({ session }) => bookingRepository.mine(session.userId),
});

export const roomsHandler = createHandler({
  params: IdParamsSchema,
  query: DayQuerySchema,
  run: ({ session, params, query }) =>
    bookingRepository.rooms(session.userId, params.id, query.day),
});

export const setupOfficesHandler = createHandler({
  run: ({ session }) => bookingRepository.setupOffices(session.userId),
});

export const setupFloorHandler = createHandler({
  params: IdParamsSchema,
  run: ({ session, params }) => bookingRepository.setupFloor(session.userId, params.id),
});

export const blockPreviewHandler = createHandler({
  params: IdParamsSchema,
  query: RangeQuerySchema,
  run: ({ session, params, query }) =>
    bookingRepository.blockPreview(session.userId, params.id, query.from, query.to),
});
