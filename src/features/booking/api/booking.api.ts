import { httpClient } from '@/shared/lib/http-client';
import { BOOKING_ENDPOINTS } from '../constants/booking.constants';
import { FloorSchema, MineSchema, OfficesSchema, WhosInSchema } from '../schemas/booking.schema';
import { bookDeskAction, cancelBookingAction, checkInAction } from '../server/booking.actions';

export const bookingApi = {
  offices: () => httpClient.get(BOOKING_ENDPOINTS.offices, {}, OfficesSchema),
  floor: (floorId: string, day: string) =>
    httpClient.get(BOOKING_ENDPOINTS.floor(floorId), { day }, FloorSchema),
  whosIn: (locationId: string, day: string) =>
    httpClient.get(BOOKING_ENDPOINTS.whosIn(locationId), { day }, WhosInSchema),
  mine: () => httpClient.get(BOOKING_ENDPOINTS.mine, {}, MineSchema),
  bookDesk: bookDeskAction,
  checkIn: checkInAction,
  cancel: cancelBookingAction,
};
