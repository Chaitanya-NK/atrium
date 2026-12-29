'use client';

import { useTranslations } from 'next-intl';
import { RadioCard, RadioGroup } from '@kineticui/ui';
import { cn } from '@kineticui/core';
import type { ThemeChoice } from '@/shared/types/preferences.types';
import { useChangePreferences } from './use-save-preferences';

const THEMES: readonly ThemeChoice[] = ['dark', 'light', 'system'];

/** A tiny picture of Atrium in each theme (the device one is half and half). */
function ThemePreview({ theme }: { theme: ThemeChoice }) {
  const pane = (dark: boolean, className?: string) => (
    <span className={cn('flex flex-1', dark ? 'bg-[#0a0a0b]' : 'bg-[#f6f6f4]', className)}>
      <span className={cn('flex w-1/3 flex-col gap-1.5 p-2', dark ? 'bg-[#111114]' : 'bg-white')}>
        <span className="size-3 rounded bg-[#c6f432]" />
        <span className={cn('h-1.5 rounded', dark ? 'bg-[#26262c]' : 'bg-[#e4e4e0]')} />
        <span className={cn('h-1.5 w-3/4 rounded', dark ? 'bg-[#26262c]' : 'bg-[#e4e4e0]')} />
      </span>
      <span className="flex flex-1 flex-col gap-1.5 p-2">
        <span className={cn('h-2 w-1/2 rounded', dark ? 'bg-[#3a3a42]' : 'bg-[#d4d4d0]')} />
        <span
          className={cn(
            'flex-1 rounded-md border',
            dark ? 'border-[#26262c] bg-[#111114]' : 'border-[#e4e4e0] bg-white',
          )}
        />
      </span>
    </span>
  );
  return (
    <span aria-hidden className="border-border flex h-24 w-full overflow-hidden rounded-lg border">
      {theme === 'system' ? (
        <>
          {pane(true)}
          {pane(false)}
        </>
      ) : (
        pane(theme === 'dark')
      )}
    </span>
  );
}

export function LookTab() {
  const t = useTranslations('settings.look');
  const { preferences, change } = useChangePreferences();
  return (
    <section className="border-border bg-surface flex flex-col gap-4 rounded-2xl border p-5">
      <div>
        <h2 className="font-display text-lg font-semibold">{t('title')}</h2>
        <p className="text-muted text-sm">{t('subtitle')}</p>
      </div>
      <RadioGroup
        aria-label={t('title')}
        value={preferences.theme}
        onValueChange={(v) => void change({ theme: v as ThemeChoice })}
        className="grid gap-3 sm:grid-cols-3"
      >
        {THEMES.map((theme) => (
          <RadioCard
            key={theme}
            value={theme}
            title={t(`themes.${theme}`)}
            description={
              <span className="mt-2 flex flex-col gap-2">
                <ThemePreview theme={theme} />
                {t(`hints.${theme}`)}
              </span>
            }
          />
        ))}
      </RadioGroup>
    </section>
  );
}
