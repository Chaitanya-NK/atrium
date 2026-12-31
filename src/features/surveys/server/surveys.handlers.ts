import 'server-only';
import { createHandler } from '@/server/http/handler';
import { SURVEY_MANAGE_ROLES } from '../constants/surveys.constants';
import { IdParamsSchema } from '../schemas/surveys.schema';
import { surveysRepository } from './surveys.repository';

export const mineHandler = createHandler({
  run: ({ session }) =>
    surveysRepository.mine(
      session.userId,
      SURVEY_MANAGE_ROLES.some((role) => session.roles.includes(role)),
    ),
});

export const questionsHandler = createHandler({
  params: IdParamsSchema,
  run: ({ session, params }) => surveysRepository.questions(session.userId, params.id),
});

export const manageHandler = createHandler({
  run: ({ session }) => surveysRepository.manage(session.userId),
});

export const templatesHandler = createHandler({
  run: ({ session }) => surveysRepository.templates(session.userId),
});

export const getHandler = createHandler({
  params: IdParamsSchema,
  run: ({ session, params }) => surveysRepository.get(session.userId, params.id),
});

export const roundsHandler = createHandler({
  params: IdParamsSchema,
  run: ({ session, params }) => surveysRepository.rounds(session.userId, params.id),
});

export const resultsHandler = createHandler({
  params: IdParamsSchema,
  run: ({ session, params }) => surveysRepository.results(session.userId, params.id),
});

export const exportHandler = createHandler({
  params: IdParamsSchema,
  run: ({ session, params }) => surveysRepository.exportRows(session.userId, params.id),
});
