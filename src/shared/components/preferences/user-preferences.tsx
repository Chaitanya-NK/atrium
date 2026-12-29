'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { NextIntlClientProvider, useLocale, useMessages, useTimeZone } from 'next-intl';
import { useTheme } from '@kineticui/core/theme';
import { LocaleProvider } from '@kineticui/ui';
import { DEFAULT_PREFERENCES, type Preferences } from '@/shared/types/preferences.types';
import { localeFor } from '@/shared/utils/preferences.utils';

interface PreferencesContextValue {
  preferences: Preferences;
  /** Applies at once; the caller saves it. */
  setPreferences: (next: Preferences) => void;
}

const PreferencesContext = createContext<PreferencesContextValue>({
  preferences: DEFAULT_PREFERENCES,
  setPreferences: () => undefined,
});

export const usePreferences = () => useContext(PreferencesContext);

/**
 * The signed-in person's look and date settings for everything inside: the theme, and a locale
 * carrying their clock and first day of the week, for next-intl and for Kinetic's components.
 */
export function UserPreferences({
  initial,
  children,
}: {
  initial: Preferences;
  children: ReactNode;
}) {
  const [preferences, setPreferences] = useState(initial);
  const base = useLocale();
  const messages = useMessages();
  const timeZone = useTimeZone();
  const { mode, setMode } = useTheme();
  const locale = localeFor(base, preferences);

  // Their saved theme wins over whatever this browser last remembered.
  useEffect(() => {
    if (mode !== preferences.theme) setMode(preferences.theme);
    // Only when the choice changes, not on every mode change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preferences.theme]);

  return (
    <PreferencesContext.Provider value={{ preferences, setPreferences }}>
      <NextIntlClientProvider
        locale={locale as typeof base}
        messages={messages}
        timeZone={timeZone}
      >
        <LocaleProvider locale={locale} timeZone={timeZone} currency="INR">
          {children}
        </LocaleProvider>
      </NextIntlClientProvider>
    </PreferencesContext.Provider>
  );
}
