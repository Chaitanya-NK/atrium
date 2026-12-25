import 'server-only';
import { createHandler } from '@/server/http/handler';
import { ChecklistParamsSchema } from '../schemas/onboarding.schema';
import { onboardingRepository } from './onboarding.repository';

export const viewerHandler = createHandler({
  run: ({ session }) => onboardingRepository.viewer(session.userId),
});

export const boardHandler = createHandler({
  run: async ({ session }) => {
    const rows = await onboardingRepository.board(session.userId);
    return rows ? { rows } : null;
  },
});

export const myTasksHandler = createHandler({
  run: async ({ session }) => ({ tasks: await onboardingRepository.mine(session.userId) }),
});

export const checklistHandler = createHandler({
  params: ChecklistParamsSchema,
  run: ({ session, params }) => onboardingRepository.checklist(session.userId, params.id),
});

export const templatesHandler = createHandler({
  run: async ({ session }) => {
    const templates = await onboardingRepository.templates(session.userId);
    return templates ? { templates } : null;
  },
});
