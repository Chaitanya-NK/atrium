import type { EventItem } from '../schemas/events.schema';

/** Where it happens, in words: "Terrace, Bengaluru office", "Online", or both. */
export function placeOf(
  e: Pick<EventItem, 'mode' | 'venue' | 'location'>,
  online: string,
  office: (name: string) => string,
) {
  const inPerson = [e.venue, e.location ? office(e.location) : null].filter(Boolean).join(', ');
  if (e.mode === 'online') return online;
  if (e.mode === 'both') return [inPerson, online].filter(Boolean).join(' · ');
  return inPerson;
}

/** Places taken, as a share of the limit (0–100), or null without a limit. */
export function fullness(e: Pick<EventItem, 'capacity' | 'going'>): number | null {
  if (!e.capacity) return null;
  return Math.min(100, Math.round((100 * e.going) / e.capacity));
}
