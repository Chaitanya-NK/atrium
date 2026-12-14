'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { momentsApi } from '../api/moments.api';
import { momentKeys } from '../constants/moments.constants';
import type { MomentRail, WishInput } from '../schemas/moment.schema';
import { toggleWishAction } from '../server/moments.actions';

export function useMomentRail() {
  return useQuery({ queryKey: momentKeys.rail(), queryFn: momentsApi.getRail });
}

export function useToggleWish() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: WishInput) => {
      const result = await toggleWishAction(input);
      if (!result.ok) throw new Error(result.code);
      return result.data;
    },
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: momentKeys.rail() });
      const previous = queryClient.getQueryData<MomentRail>(momentKeys.rail());
      queryClient.setQueryData<MomentRail>(momentKeys.rail(), (rail) =>
        rail
          ? {
              ...rail,
              celebrations: rail.celebrations.map((c) =>
                c.employeeId === input.employeeId && c.kind === input.kind
                  ? {
                      ...c,
                      wishedByMe: !c.wishedByMe,
                      wishCount: c.wishCount + (c.wishedByMe ? -1 : 1),
                    }
                  : c,
              ),
            }
          : rail,
      );
      return { previous };
    },
    onError: (_error, _input, context) => {
      if (context?.previous) queryClient.setQueryData(momentKeys.rail(), context.previous);
    },
    // Refetch so the avatar stack shows your face (and the server's real count).
    onSettled: () => queryClient.invalidateQueries({ queryKey: momentKeys.rail() }),
  });
}
