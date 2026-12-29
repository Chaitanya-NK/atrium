'use client';

import { useFormatter, useNow, useTranslations } from 'next-intl';
import { SegmentedControl } from '@kineticui/ui';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { useChangePreferences } from './use-save-preferences';

const H12 = '12';
const H24 = '24';
const MONDAY = '1';
const SUNDAY = '0';

export function DateTimeTab() {
  const t = useTranslations('settings.dateTime');
  const format = useFormatter();
  const now = useNow();
  const { preferences, change } = useChangePreferences();
  const sample = format.dateTime(now, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: APP_TIME_ZONE,
  });

  return (
    <section className="border-border bg-surface flex max-w-[640px] flex-col gap-5 rounded-2xl border p-5">
      <h2 className="font-display text-lg font-semibold">{t('title')}</h2>
      <div className="flex items-center gap-3">
        <span className="flex-1 text-sm">{t('clock')}</span>
        <SegmentedControl
          aria-label={t('clock')}
          defaultValue={H12}
          value={preferences.clock24h ? H24 : H12}
          onValueChange={(v) => void change({ clock24h: v === H24 })}
          options={[
            { value: H12, label: t('h12') },
            { value: H24, label: t('h24') },
          ]}
          className="whitespace-nowrap"
        />
      </div>
      <div className="flex items-center gap-3">
        <span className="flex-1 text-sm">{t('weekStart')}</span>
        <SegmentedControl
          aria-label={t('weekStart')}
          defaultValue={MONDAY}
          value={String(preferences.weekStart)}
          onValueChange={(v) => void change({ weekStart: v === SUNDAY ? 0 : 1 })}
          options={[
            { value: MONDAY, label: t('monday') },
            { value: SUNDAY, label: t('sunday') },
          ]}
          className="whitespace-nowrap"
        />
      </div>
      <div className="border-border bg-background flex flex-col gap-1 rounded-xl border p-4">
        <span className="text-subtle text-xs">{t('looksLike')}</span>
        <span className="tabular-nums">{sample}</span>
        <span className="text-subtle text-xs">
          {t('note', { day: preferences.weekStart === 0 ? t('sunday') : t('monday') })}
        </span>
      </div>
    </section>
  );
}
