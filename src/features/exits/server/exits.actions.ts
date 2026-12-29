'use server';

import { after } from 'next/server';
import { createAction } from '@/server/actions/action';
import { sendDueLetters } from '@/server/exits/send-letters';
import {
  APPROVE_RULES,
  CONTACT_RULES,
  LETTER_RULES,
  SETTINGS_RULES,
  TEMPLATE_RULES,
} from '../constants/exits.constants';
import {
  ApproveLetterSchema,
  ContactSchema,
  SaveLetterSchema,
  SaveSettingsSchema,
  SaveTemplateSchema,
} from '../schemas/exits.schema';
import { exitsRepository } from './exits.repository';

export const saveLetterAction = createAction({
  input: SaveLetterSchema,
  rules: LETTER_RULES,
  run: ({ session, input }) => exitsRepository.saveLetter(session.userId, input),
});

/** Approving after the last day began sends the letter straight away, after the answer. */
export const approveLetterAction = createAction({
  input: ApproveLetterSchema,
  rules: APPROVE_RULES,
  run: async ({ session, input }) => {
    const { due } = await exitsRepository.approve(session.userId, input);
    if (due) after(() => sendDueLetters(input.employeeId));
    return { sendingNow: due };
  },
});

export const saveContactAction = createAction({
  input: ContactSchema,
  rules: CONTACT_RULES,
  run: ({ session, input }) => exitsRepository.saveContact(session.userId, input),
});

export const saveTemplateAction = createAction({
  input: SaveTemplateSchema,
  rules: TEMPLATE_RULES,
  run: ({ session, input }) => exitsRepository.saveTemplate(session.userId, input),
});

export const saveSettingsAction = createAction({
  input: SaveSettingsSchema,
  rules: SETTINGS_RULES,
  run: ({ session, input }) => exitsRepository.saveSettings(session.userId, input),
});
