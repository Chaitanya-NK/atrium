'use server';

import { createAction } from '@/server/actions/action';
import { BOOK_RULES, BOOKING_RULES, ROOM_RULES, SETUP_RULES } from '../constants/booking.constants';
import {
  BlockAddSchema,
  BookDeskSchema,
  BookRoomSchema,
  CancelSchema,
  FloorSaveSchema,
  IdSchema,
  SpaceSaveSchema,
} from '../schemas/booking.schema';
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

export const bookRoomAction = createAction({
  input: BookRoomSchema,
  rules: ROOM_RULES,
  run: ({ session, input }) => bookingRepository.bookRoom(session.userId, input),
});

export const saveFloorAction = createAction({
  input: FloorSaveSchema,
  rules: SETUP_RULES,
  run: ({ session, input }) => bookingRepository.saveFloor(session.userId, input),
});

export const deleteFloorAction = createAction({
  input: IdSchema,
  rules: SETUP_RULES,
  run: ({ session, input }) => bookingRepository.deleteFloor(session.userId, input.id),
});

export const saveSpaceAction = createAction({
  input: SpaceSaveSchema,
  rules: SETUP_RULES,
  run: ({ session, input }) => bookingRepository.saveSpace(session.userId, input),
});

export const removeSpaceAction = createAction({
  input: IdSchema,
  rules: SETUP_RULES,
  run: ({ session, input }) => bookingRepository.removeSpace(session.userId, input.id),
});

export const addBlockAction = createAction({
  input: BlockAddSchema,
  rules: SETUP_RULES,
  run: ({ session, input }) => bookingRepository.addBlock(session.userId, input),
});

export const removeBlockAction = createAction({
  input: IdSchema,
  rules: SETUP_RULES,
  run: ({ session, input }) => bookingRepository.removeBlock(session.userId, input.id),
});
