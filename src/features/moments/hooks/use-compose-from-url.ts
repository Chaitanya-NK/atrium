'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { z } from 'zod';
import { MOMENT_PARAMS } from '../constants/moments.constants';
import { MomentKind } from '../enums/moment.enums';
import type { ComposerDraft } from '../types/moment.types';

const ComposeParamsSchema = z.object({ compose: z.literal(MomentKind.Kudos), to: z.uuid() });

/**
 * A draft asked for in the URL (e.g. "Give kudos" on a profile), read once on arrival.
 * The params are then removed, so a reload or Back doesn't open the composer again.
 */
export function useComposeFromUrl(): ComposerDraft | null {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const [draft] = useState<ComposerDraft | null>(() => {
    const parsed = ComposeParamsSchema.safeParse({
      compose: params.get(MOMENT_PARAMS.compose),
      to: params.get(MOMENT_PARAMS.to),
    });
    return parsed.success
      ? { body: '', taggedIds: [], kind: MomentKind.Kudos, kudosToId: parsed.data.to }
      : null;
  });

  useEffect(() => {
    if (!params.has(MOMENT_PARAMS.compose) && !params.has(MOMENT_PARAMS.to)) return;
    const next = new URLSearchParams(params.toString());
    next.delete(MOMENT_PARAMS.compose);
    next.delete(MOMENT_PARAMS.to);
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [params, pathname, router]);

  return draft;
}
