'use server';

import { z } from 'zod';
import { createAction } from '@/server/actions/action';
import {
  ASK_ME_ABOUT_RULES,
  PHOTO_RULES,
  PHOTO_UPLOAD_RULES,
  PROFILE_SECTION_RULES,
  SKILLS_RULES,
} from '../constants/people.constants';
import {
  RequestPhotoUploadSchema,
  SectionInputSchema,
  SetAskMeAboutSchema,
  SetPhotoSchema,
  SetSkillsSchema,
} from '../schemas/people.schema';
import { peopleRepository } from './people.repository';

export const updateProfileSectionAction = createAction({
  input: SectionInputSchema,
  rules: PROFILE_SECTION_RULES,
  run: ({ session, input }) => peopleRepository.updateSection(session.userId, input),
});

export const setMySkillsAction = createAction({
  input: SetSkillsSchema,
  rules: SKILLS_RULES,
  run: ({ session, input }) => peopleRepository.setSkills(session.userId, input),
});

export const setMyAskMeAboutAction = createAction({
  input: SetAskMeAboutSchema,
  rules: ASK_ME_ABOUT_RULES,
  run: ({ session, input }) => peopleRepository.setAskMeAbout(session.userId, input),
});

/** Step 1 of a photo change: a one-time S3 upload permission. */
export const requestPhotoUploadAction = createAction({
  input: RequestPhotoUploadSchema,
  rules: PHOTO_UPLOAD_RULES,
  run: ({ session, input }) =>
    peopleRepository.requestPhotoUpload(session.userId, input.contentType),
});

/** Step 2, after the browser finished uploading: make it my photo. */
export const setMyPhotoAction = createAction({
  input: SetPhotoSchema,
  rules: PHOTO_RULES,
  run: ({ session, input }) => peopleRepository.setPhoto(session.userId, input.uploadId),
});

export const clearMyPhotoAction = createAction({
  input: z.object({}),
  rules: [],
  run: ({ session }) => peopleRepository.clearPhoto(session.userId),
});
