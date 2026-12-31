'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { bookingApi } from '../api/booking.api';
import { bookingKeys } from '../constants/booking.constants';
import type {
  BlockAddInput,
  BookDeskInput,
  BookRoomInput,
  FloorSaveInput,
  SpaceSaveInput,
} from '../schemas/booking.schema';

export const useOffices = () =>
  useQuery({ queryKey: bookingKeys.offices(), queryFn: bookingApi.offices });

export const useFloor = (floorId: string | null, day: string) =>
  useQuery({
    queryKey: bookingKeys.floor(floorId ?? '', day),
    queryFn: () => bookingApi.floor(floorId ?? '', day),
    enabled: floorId !== null,
    placeholderData: keepPreviousData,
  });

export const useWhosIn = (locationId: string | null, day: string) =>
  useQuery({
    queryKey: bookingKeys.whosIn(locationId ?? '', day),
    queryFn: () => bookingApi.whosIn(locationId ?? '', day),
    enabled: locationId !== null,
  });

export const useMyBookings = () =>
  useQuery({ queryKey: bookingKeys.mine(), queryFn: bookingApi.mine });

function useRefresh() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: bookingKeys.all });
    void queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };
}

export function useBookDesk() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (i: BookDeskInput) => bookingApi.bookDesk(i),
    onSuccess: refresh,
  });
}

export function useCheckIn() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: string) => bookingApi.checkIn({ id }),
    onSuccess: refresh,
  });
}

export function useCancelBooking() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (i: { id: string; series: boolean }) => bookingApi.cancel(i),
    onSuccess: refresh,
  });
}

export const useRooms = (locationId: string | null, day: string) =>
  useQuery({
    queryKey: bookingKeys.rooms(locationId ?? '', day),
    queryFn: () => bookingApi.rooms(locationId ?? '', day),
    enabled: locationId !== null,
    placeholderData: keepPreviousData,
  });

export function useBookRoom() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (i: BookRoomInput) => bookingApi.bookRoom(i),
    onSuccess: refresh,
  });
}

export const useSetupOffices = () =>
  useQuery({ queryKey: bookingKeys.setup(), queryFn: bookingApi.setup });

export const useSetupFloor = (floorId: string | null) =>
  useQuery({
    queryKey: bookingKeys.setupFloor(floorId ?? ''),
    queryFn: () => bookingApi.setupFloor(floorId ?? ''),
    enabled: floorId !== null,
    placeholderData: keepPreviousData,
  });

export const useBlockPreview = (spaceId: string | null, from: string | null, to: string | null) =>
  useQuery({
    queryKey: bookingKeys.blockPreview(spaceId ?? '', from ?? '', to ?? ''),
    queryFn: () => bookingApi.blockPreview(spaceId ?? '', from ?? '', to ?? ''),
    enabled: spaceId !== null && from !== null && to !== null && to >= from,
  });

export function useSaveFloor() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (i: FloorSaveInput) => bookingApi.saveFloor(i),
    onSuccess: refresh,
  });
}

export function useDeleteFloor() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: string) => bookingApi.deleteFloor({ id }),
    onSuccess: refresh,
  });
}

export function useSaveSpace() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (i: SpaceSaveInput) => bookingApi.saveSpace(i),
    onSuccess: refresh,
  });
}

export function useRemoveSpace() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: string) => bookingApi.removeSpace({ id }),
    onSuccess: refresh,
  });
}

export function useAddBlock() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (i: BlockAddInput) => bookingApi.addBlock(i),
    onSuccess: refresh,
  });
}

export function useRemoveBlock() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: string) => bookingApi.removeBlock({ id }),
    onSuccess: refresh,
  });
}
