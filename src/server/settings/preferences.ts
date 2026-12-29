import 'server-only';
import { z } from 'zod';
import { callFn } from '@/server/db/call';
import { DEFAULT_PREFERENCES, type Preferences } from '@/shared/types/preferences.types';

const PreferencesRowSchema = z
  .object({
    theme: z.enum(['dark', 'light', 'system']),
    clock_24h: z.boolean(),
    week_start: z.union([z.literal(0), z.literal(1)]),
  })
  .transform((r): Preferences => ({
    theme: r.theme,
    clock24h: r.clock_24h,
    weekStart: r.week_start,
  }));

/** The person's look and date settings (defaults until they choose). */
export async function preferencesFor(userId: string): Promise<Preferences> {
  const [row] = await callFn('my_settings_get', [userId], PreferencesRowSchema);
  return row ?? DEFAULT_PREFERENCES;
}
