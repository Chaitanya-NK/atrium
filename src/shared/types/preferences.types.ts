export type ThemeChoice = 'dark' | 'light' | 'system';

/** Each person's look and date settings, the same on every device. */
export interface Preferences {
  theme: ThemeChoice;
  /** 24-hour clock (14:30) rather than 2:30 pm. */
  clock24h: boolean;
  /** 0 Sunday, 1 Monday. */
  weekStart: 0 | 1;
}

export const DEFAULT_PREFERENCES: Preferences = { theme: 'dark', clock24h: false, weekStart: 1 };
