'use server';

import { createAction } from '@/server/actions/action';
import {
  MOMENT_CREATE_RULES,
  MOMENT_DELETE_RULES,
  MOMENT_LIKE_RULES,
  MOMENT_UPLOAD_RULES,
} from '../constants/moments.constants';
import { CreateMomentSchema, MomentIdSchema, RequestUploadSchema } from '../schemas/moment.schema';
import { momentsRepository } from './moments.repository';

export const createMomentAction = createAction({
  input: CreateMomentSchema,
  rules: MOMENT_CREATE_RULES,
  run: ({ session, input }) => momentsRepository.create(session.userId, input),
});

export const toggleMomentLikeAction = createAction({
  input: MomentIdSchema,
  rules: MOMENT_LIKE_RULES,
  run: ({ session, input }) => momentsRepository.toggleLike(session.userId, input.momentId),
});

export const deleteMomentAction = createAction({
  input: MomentIdSchema,
  rules: MOMENT_DELETE_RULES,
  run: ({ session, input }) => momentsRepository.remove(session.userId, input.momentId),
});

export const requestMomentImageUploadAction = createAction({
  input: RequestUploadSchema,
  rules: MOMENT_UPLOAD_RULES,
  run: ({ session, input }) =>
    momentsRepository.requestImageUpload(session.userId, input.contentType),
});
