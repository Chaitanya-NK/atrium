export const SETTINGS_TABS = ['notifications', 'sign-in', 'look', 'date-time'] as const;
export type SettingsTab = (typeof SETTINGS_TABS)[number];

export const PASSWORD_RULES = ['wrong_password', 'locked', 'same_password'] as const;
export const GOOGLE_RULES = ['needs_password'] as const;

export const SETTINGS_ENDPOINTS = { signIn: '/api/v1/me/sign-in' } as const;

export const settingsKeys = {
  all: ['settings'] as const,
  signIn: () => [...settingsKeys.all, 'sign-in'] as const,
};

/** Where "Link Google" starts: the server checks you're signed in and remembers why. */
export const GOOGLE_LINK_URL = '/api/auth/google?link=1';
