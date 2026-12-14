import 'server-only';
import { createHandler } from '@/server/http/handler';
import { homeRepository } from './home.repository';

export const getSummaryHandler = createHandler({
  run: ({ session }) => homeRepository.getSummary(session.userId),
});
