'use server';

import { createAction } from '@/server/actions/action';
import { BOOK_RULES, BOOKING_RULES } from '../constants/booking.constants';
import { BookDeskSchema, CancelSchema, IdSchema } from '../schemas/booking.schema';
import { bookingRepository } from './booking.repository';

export const bookDeskAction = createAction({
  input: BookDeskSchema,
  rules: BOOK_RULES,
  run: ({ session, input }) => bookingRepository.bookDesk(session.userId, input),
});

export const checkInAction = createAction({
  input: IdSchema,
  rules: BOOKING_RULES,
  run: ({ session, input }) => bookingRepository.checkIn(session.userId, input.id),
});

export const cancelBookingAction = createAction({
  input: CancelSchema,
  rules: BOOKING_RULES,
  run: ({ session, input }) => bookingRepository.cancel(session.userId, input.id, input.series),
});
