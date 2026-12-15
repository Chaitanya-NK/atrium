'use server';

import { createAction } from '@/server/actions/action';
import { PROFILE_SECTION_RULES, SKILLS_RULES } from '../constants/people.constants';
import { SectionInputSchema, SetSkillsSchema } from '../schemas/people.schema';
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
