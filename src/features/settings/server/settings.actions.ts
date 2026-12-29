'use server';

import { after } from 'next/server';
import { createAction } from '@/server/actions/action';
import { hashPassword } from '@/server/auth/password';
import { checkCurrentPassword } from '@/server/auth/password-change';
import { sendPasswordChangedEmail } from '@/server/auth/password-reset';
import { getRequestMeta } from '@/server/http/request-meta';
import { GOOGLE_RULES, PASSWORD_RULES } from '../constants/settings.constants';
import {
  ChangePasswordServerSchema,
  SavePreferencesSchema,
  SignOutSchema,
} from '../schemas/settings.schema';
import { settingsRepository } from './settings.repository';
import { z } from 'zod';

export const savePreferencesAction = createAction({
  input: SavePreferencesSchema,
  rules: [],
  run: ({ session, input }) => settingsRepository.savePreferences(session.userId, input),
});

type PasswordProblem = (typeof PASSWORD_RULES)[number];

/** Checks the current password (if there is one), sets the new one, tells the owner by email. */
export const changePasswordAction = createAction({
  input: ChangePasswordServerSchema,
  rules: [],
  run: async ({ session, input }): Promise<{ problem: PasswordProblem | null }> => {
    const check = await checkCurrentPassword(session.email, input.current);
    if (check === 'locked') return { problem: 'locked' };
    if (check === 'wrong') return { problem: 'wrong_password' };
    if (check === 'ok' && input.current === input.password) return { problem: 'same_password' };

    const [person] = await settingsRepository.setPassword(
      session.userId,
      await hashPassword(input.password),
      session.sessionId,
      input.signOutOthers,
    );
    const meta = await getRequestMeta();
    if (person) {
      after(() =>
        sendPasswordChangedEmail(person, meta).catch((e) => console.error('Password email', e)),
      );
    }
    return { problem: null };
  },
});

export const signOutSessionsAction = createAction({
  input: SignOutSchema,
  rules: [],
  run: ({ session, input }) =>
    settingsRepository.signOut(session.userId, session.sessionId, input.key),
});

export const unlinkGoogleAction = createAction({
  input: z.object({}),
  rules: GOOGLE_RULES,
  run: ({ session }) => settingsRepository.unlinkGoogle(session.userId),
});
