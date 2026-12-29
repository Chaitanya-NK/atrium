import type { Preferences } from '@/shared/types/preferences.types';

/**
 * The locale every date and time is written in: Indian English, with the person's clock and first
 * day of the week as Unicode extensions (fw = first weekday, hc = hour cycle). Intl, next-intl and
 * Kinetic all read these, so a choice here reaches every formatted time and every calendar.
 */
export function localeFor(base: string, prefs: Pick<Preferences, 'clock24h' | 'weekStart'>) {
  return `${base}-u-fw-${prefs.weekStart === 0 ? 'sun' : 'mon'}-hc-${prefs.clock24h ? 'h23' : 'h12'}`;
}

/** Monday-first index (0 Monday … 6 Sunday) turned into the person's order. */
export function weekdayOrder<T>(mondayFirst: readonly T[], weekStart: 0 | 1): T[] {
  if (weekStart === 1) return [...mondayFirst];
  return [mondayFirst[6]!, ...mondayFirst.slice(0, 6)];
}
