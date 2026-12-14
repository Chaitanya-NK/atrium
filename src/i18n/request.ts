import { getRequestConfig } from 'next-intl/server';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import messages from '../../messages/en.json';

export const DEFAULT_LOCALE = 'en-IN';

export default getRequestConfig(async () => ({
  locale: DEFAULT_LOCALE,
  timeZone: APP_TIME_ZONE,
  messages,
}));
