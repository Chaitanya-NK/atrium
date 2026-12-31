import { httpClient } from '@/shared/lib/http-client';
import { BOOKING_ENDPOINTS } from '../constants/booking.constants';
import {
  BlockPreviewSchema,
  FloorSchema,
  MineSchema,
  OfficesSchema,
  RoomsSchema,
  SetupFloorSchema,
  SetupOfficesSchema,
  WhosInSchema,
} from '../schemas/booking.schema';
import {
  addBlockAction,
  bookDeskAction,
  bookRoomAction,
  cancelBookingAction,
  checkInAction,
  deleteFloorAction,
  removeBlockAction,
  removeSpaceAction,
  saveFloorAction,
  saveSpaceAction,
} from '../server/booking.actions';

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
  rooms: (locationId: string, day: string) =>
    httpClient.get(BOOKING_ENDPOINTS.rooms(locationId), { day }, RoomsSchema),
  bookRoom: bookRoomAction,
  setup: () => httpClient.get(BOOKING_ENDPOINTS.setup, {}, SetupOfficesSchema),
  setupFloor: (floorId: string) =>
    httpClient.get(BOOKING_ENDPOINTS.setupFloor(floorId), {}, SetupFloorSchema),
  blockPreview: (spaceId: string, from: string, to: string) =>
    httpClient.get(BOOKING_ENDPOINTS.blockPreview(spaceId), { from, to }, BlockPreviewSchema),
  saveFloor: saveFloorAction,
  deleteFloor: deleteFloorAction,
  saveSpace: saveSpaceAction,
  removeSpace: removeSpaceAction,
  addBlock: addBlockAction,
  removeBlock: removeBlockAction,
};
