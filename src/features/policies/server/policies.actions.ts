'use server';

import { after } from 'next/server';
import { createAction } from '@/server/actions/action';
import {
  ACK_RULES,
  CREATE_RULES,
  PUBLISH_RULES,
  REMIND_RULES,
  RETIRE_RULES,
  UPDATE_RULES,
  UPLOAD_RULES,
} from '../constants/policies.constants';
import {
  AckSchema,
  createPolicySchema,
  publishVersionSchema,
  RemindSchema,
  RequestUploadSchema,
  RetireSchema,
  updatePolicySchema,
} from '../schemas/policies.schema';
import { policiesRepository } from './policies.repository';
import { emailPolicyReminders } from './policy-email';

// The browser shows translated messages; here only the rules matter.
const messages = {
  titleRequired: 'titleRequired',
  titleTooLong: 'titleTooLong',
  changesTooLong: 'changesTooLong',
};

export const ackPolicyAction = createAction({
  input: AckSchema,
  rules: ACK_RULES,
  run: ({ session, input }) => policiesRepository.ack(session.userId, input),
});

export const requestPolicyUploadAction = createAction({
  input: RequestUploadSchema,
  rules: UPLOAD_RULES,
  run: ({ session }) => policiesRepository.requestUpload(session.userId),
});

export const createPolicyAction = createAction({
  input: createPolicySchema(messages),
  rules: CREATE_RULES,
  run: ({ session, input }) => policiesRepository.create(session.userId, input),
});

export const publishVersionAction = createAction({
  input: publishVersionSchema(messages),
  rules: PUBLISH_RULES,
  run: ({ session, input }) => policiesRepository.publish(session.userId, input),
});

export const updatePolicyAction = createAction({
  input: updatePolicySchema(messages),
  rules: UPDATE_RULES,
  run: ({ session, input }) => policiesRepository.update(session.userId, input),
});

export const retirePolicyAction = createAction({
  input: RetireSchema,
  rules: RETIRE_RULES,
  run: ({ session, input }) => policiesRepository.setRetired(session.userId, input),
});

/** Emails everyone who hasn't confirmed, after the answer. Once a day a policy. */
export const remindPolicyAction = createAction({
  input: RemindSchema,
  rules: REMIND_RULES,
  run: async ({ session, input }) => {
    const rows = await policiesRepository.claimReminder(session.userId, input.policyId);
    after(() => emailPolicyReminders(rows, input.policyId));
    return { count: rows.length };
  },
});
