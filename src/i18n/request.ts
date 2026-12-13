import { getRequestConfig } from 'next-intl/server';
import messages from '../../messages/en.json';

export const DEFAULT_LOCALE = 'en-IN';
export const TIME_ZONE = 'Asia/Kolkata';

export default getRequestConfig(async () => ({
  locale: DEFAULT_LOCALE,
  timeZone: TIME_ZONE,
  messages,
}));
