import 'server-only';
import { createHandler } from '@/server/http/handler';
import { PROJECT_CREATE_ROLES } from '../constants/projects.constants';
import { ProjectParamsSchema } from '../schemas/projects.schema';
import { projectsRepository } from './projects.repository';

export const listProjectsHandler = createHandler({
  run: ({ session }) =>
    projectsRepository.list(
      session.userId,
      PROJECT_CREATE_ROLES.some((role) => session.roles.includes(role)),
    ),
});

export const getProjectHandler = createHandler({
  params: ProjectParamsSchema,
  run: ({ session, params }) => projectsRepository.get(session.userId, params.id),
});

export const listCandidatesHandler = createHandler({
  run: async ({ session }) => ({ people: await projectsRepository.candidates(session.userId) }),
});
