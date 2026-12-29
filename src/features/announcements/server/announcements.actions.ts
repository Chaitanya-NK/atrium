'use server';

import { createAction } from '@/server/actions/action';
import { sendDueAnnouncements } from '@/server/announcements/send-due';
import { CONFIRM_RULES, SAVE_RULES } from '../constants/announcements.constants';
import { AnnouncementServerSchema, IdSchema } from '../schemas/announcements.schema';
import { announcementsRepository } from './announcements.repository';

/** Saves; one published now goes out at once (the rest when their time comes). */
export const saveAnnouncementAction = createAction({
  input: AnnouncementServerSchema,
  rules: SAVE_RULES,
  run: async ({ session, input }) => {
    const id = await announcementsRepository.save(session.userId, input);
    if (!input.draft) await sendDueAnnouncements();
    return { id };
  },
});

export const deleteAnnouncementAction = createAction({
  input: IdSchema,
  rules: [],
  run: ({ session, input }) => announcementsRepository.remove(session.userId, input.id),
});

export const openAnnouncementAction = createAction({
  input: IdSchema,
  rules: [],
  run: ({ session, input }) => announcementsRepository.open(session.userId, input.id),
});

export const confirmAnnouncementAction = createAction({
  input: IdSchema,
  rules: CONFIRM_RULES,
  run: ({ session, input }) => announcementsRepository.confirm(session.userId, input.id),
});

export const closeBannerAction = createAction({
  input: IdSchema,
  rules: [],
  run: ({ session, input }) => announcementsRepository.closeBanner(session.userId, input.id),
});
