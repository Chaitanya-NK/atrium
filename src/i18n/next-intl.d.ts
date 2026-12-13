import type messages from '../../messages/en.json';
import type { DEFAULT_LOCALE } from './request';

declare module 'next-intl' {
  interface AppConfig {
    Locale: typeof DEFAULT_LOCALE;
    Messages: typeof messages;
  }
}
