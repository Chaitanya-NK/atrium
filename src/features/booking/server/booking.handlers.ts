import 'server-only';
import { createHandler } from '@/server/http/handler';
import { DayQuerySchema, IdParamsSchema } from '../schemas/booking.schema';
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
