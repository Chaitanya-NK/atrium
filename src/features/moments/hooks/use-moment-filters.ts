'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { z } from 'zod';
import { MOMENT_PARAMS, MOMENT_TOPIC_PATTERN } from '../constants/moments.constants';
import { MomentFeedFilter } from '../enums/moment.enums';

const FilterParamSchema = z.enum(MomentFeedFilter).catch(MomentFeedFilter.Everyone);
const TopicParamSchema = z.string().regex(MOMENT_TOPIC_PATTERN).nullable().catch(null);

export const parseFeedFilter = (value: unknown): MomentFeedFilter => FilterParamSchema.parse(value);

/** The feed's tab and topic, stored in the URL so they survive reloads and work with Back. */
export function useMomentFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const filter = parseFeedFilter(params.get(MOMENT_PARAMS.tab));
  const topic = TopicParamSchema.parse(params.get(MOMENT_PARAMS.topic));

  function setParam(name: string, value: string | null) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(name, value);
    else next.delete(name);
    const query = next.toString();
    router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  return {
    filter,
    topic,
    setFilter: (value: MomentFeedFilter) =>
      setParam(MOMENT_PARAMS.tab, value === MomentFeedFilter.Everyone ? null : value),
    setTopic: (value: string | null) => setParam(MOMENT_PARAMS.topic, value),
  };
}
