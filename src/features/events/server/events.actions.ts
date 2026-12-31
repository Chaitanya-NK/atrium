'use server';

import { createAction } from '@/server/actions/action';
import { sendDueEvents } from '@/server/events/send-due';
import { ANSWER_RULES, PHOTO_RULES, SAVE_RULES } from '../constants/events.constants';
import {
  AnswerSchema,
  EventServerSchema,
  IdSchema,
  LinkPhotosSchema,
} from '../schemas/events.schema';
import { eventsRepository } from './events.repository';

export const answerEventAction = createAction({
  input: AnswerSchema,
  rules: ANSWER_RULES,
  run: ({ session, input }) => eventsRepository.answer(session.userId, input),
});

/** Saves; a new event's invites go out at once. */
export const saveEventAction = createAction({
  input: EventServerSchema,
  rules: SAVE_RULES,
  run: async ({ session, input }) => {
    const id = await eventsRepository.save(session.userId, input);
    await sendDueEvents();
    return { id };
  },
});

export const cancelEventAction = createAction({
  input: IdSchema,
  rules: [],
  run: ({ session, input }) => eventsRepository.cancel(session.userId, input.id),
});

export const linkPhotosAction = createAction({
  input: LinkPhotosSchema,
  rules: PHOTO_RULES,
  run: ({ session, input }) =>
    eventsRepository.linkPhotos(session.userId, input.id, input.momentId),
});
