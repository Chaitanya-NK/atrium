'use client';

import { useFormatter, useNow } from 'next-intl';

const MINUTE_MS = 60_000;

/** The current time in someone's office, ticking every minute. */
export function LocalTime({ timeZone }: { timeZone: string }) {
  const format = useFormatter();
  const now = useNow({ updateInterval: MINUTE_MS });
  return (
    <span suppressHydrationWarning>
      {format.dateTime(now, {
        hour: 'numeric',
        minute: '2-digit',
        timeZone,
        timeZoneName: 'short',
      })}
    </span>
  );
}
