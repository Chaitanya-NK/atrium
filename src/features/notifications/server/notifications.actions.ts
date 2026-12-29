'use server';

import { createAction } from '@/server/actions/action';
import { PREF_RULES } from '../constants/notifications.constants';
import { DismissSchema, MarkReadSchema, SavePrefSchema } from '../schemas/notifications.schema';
import { notificationsRepository } from './notifications.repository';

export const markReadAction = createAction({
  input: MarkReadSchema,
  rules: [],
  run: ({ session, input }) => notificationsRepository.markRead(session.userId, input.ids),
});

export const dismissAction = createAction({
  input: DismissSchema,
  rules: [],
  run: ({ session, input }) => notificationsRepository.dismiss(session.userId, input.ids),
});

export const savePrefAction = createAction({
  input: SavePrefSchema,
  rules: PREF_RULES,
  run: ({ session, input }) => notificationsRepository.savePref(session.userId, input),
});
