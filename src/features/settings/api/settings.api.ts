import { httpClient } from '@/shared/lib/http-client';
import { SETTINGS_ENDPOINTS } from '../constants/settings.constants';
import { SignInSchema } from '../schemas/settings.schema';
import {
  changePasswordAction,
  savePreferencesAction,
  signOutSessionsAction,
  unlinkGoogleAction,
} from '../server/settings.actions';

export const settingsApi = {
  signIn: () => httpClient.get(SETTINGS_ENDPOINTS.signIn, {}, SignInSchema),
  savePreferences: savePreferencesAction,
  changePassword: changePasswordAction,
  signOut: signOutSessionsAction,
  unlinkGoogle: unlinkGoogleAction,
};
