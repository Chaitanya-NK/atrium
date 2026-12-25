'use server';

import { createAction } from '@/server/actions/action';
import {
  DELETE_MILESTONE_RULES,
  REMOVE_MEMBER_RULES,
  SAVE_MEMBER_RULES,
  SAVE_MILESTONE_RULES,
  SAVE_PROJECT_RULES,
} from '../constants/projects.constants';
import {
  DeleteMilestoneSchema,
  memberFormSchema,
  milestoneFormSchema,
  projectFormSchema,
  RemoveMemberSchema,
} from '../schemas/projects.schema';
import { projectsRepository } from './projects.repository';

// The browser shows translated messages; here only the rules matter.
export const saveProjectAction = createAction({
  input: projectFormSchema({
    codeInvalid: 'codeInvalid',
    nameRequired: 'nameRequired',
    nameTooLong: 'nameTooLong',
    descriptionTooLong: 'descriptionTooLong',
    clientTooLong: 'clientTooLong',
    billableNeedsClient: 'billableNeedsClient',
    leadRequired: 'leadRequired',
    allocationInvalid: 'allocationInvalid',
    startRequired: 'startRequired',
    endBeforeStart: 'endBeforeStart',
  }),
  rules: SAVE_PROJECT_RULES,
  run: ({ session, input }) => projectsRepository.save(session.userId, input),
});

export const saveMemberAction = createAction({
  input: memberFormSchema({
    personRequired: 'personRequired',
    roleRequired: 'roleRequired',
    roleTooLong: 'roleTooLong',
    allocationInvalid: 'allocationInvalid',
    joinedRequired: 'joinedRequired',
  }),
  rules: SAVE_MEMBER_RULES,
  run: ({ session, input }) => projectsRepository.saveMember(session.userId, input),
});

export const removeMemberAction = createAction({
  input: RemoveMemberSchema,
  rules: REMOVE_MEMBER_RULES,
  run: ({ session, input }) => projectsRepository.removeMember(session.userId, input),
});

export const saveMilestoneAction = createAction({
  input: milestoneFormSchema({
    nameRequired: 'nameRequired',
    nameTooLong: 'nameTooLong',
    dueRequired: 'dueRequired',
  }),
  rules: SAVE_MILESTONE_RULES,
  run: ({ session, input }) => projectsRepository.saveMilestone(session.userId, input),
});

export const deleteMilestoneAction = createAction({
  input: DeleteMilestoneSchema,
  rules: DELETE_MILESTONE_RULES,
  run: ({ session, input }) => projectsRepository.deleteMilestone(session.userId, input),
});
