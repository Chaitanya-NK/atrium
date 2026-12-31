'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { bookingApi } from '../api/booking.api';
import { bookingKeys } from '../constants/booking.constants';
import type { BookDeskInput } from '../schemas/booking.schema';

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
