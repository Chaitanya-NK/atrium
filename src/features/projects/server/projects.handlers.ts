import 'server-only';
import { createHandler } from '@/server/http/handler';
import { PROJECT_CREATE_ROLES } from '../constants/projects.constants';
import {
  AllocationQuerySchema,
  PersonParamsSchema,
  ProjectParamsSchema,
} from '../schemas/projects.schema';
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

export const myProjectsHandler = createHandler({
  run: async ({ session }) => ({
    projects: await projectsRepository.personProjects(session.userId, null),
  }),
});

export const personProjectsHandler = createHandler({
  params: PersonParamsSchema,
  run: async ({ session, params }) => ({
    projects: await projectsRepository.personProjects(session.userId, params.id),
  }),
});

export const allocationHandler = createHandler({
  query: AllocationQuerySchema,
  run: async ({ session, query }) => ({
    people: await projectsRepository.allocation(session.userId, query.view),
  }),
});
