'use client';

import { useTranslations } from 'next-intl';
import { toast } from '@kineticui/ui';
import { usePreferences } from '@/shared/components/preferences/user-preferences';
import type { Preferences } from '@/shared/types/preferences.types';
import { useSavePreferences } from '../hooks/use-settings';

/** Applies a change at once, saves it, and puts it back if saving fails. */
export function useChangePreferences() {
  const t = useTranslations('settings');
  const { preferences, setPreferences } = usePreferences();
  const save = useSavePreferences();
  const change = async (patch: Partial<Preferences>) => {
    const before = preferences;
    const next = { ...preferences, ...patch };
    setPreferences(next);
    const result = await save.mutateAsync(next);
    if (result.ok) toast.success(t('saved'));
    else {
      setPreferences(before);
      toast.error(t('saveFailed'));
    }
  };
  return { preferences, change };
}
