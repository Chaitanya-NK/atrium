import 'server-only';
import { createHandler } from '@/server/http/handler';
import { concernsRepository } from './concerns.repository';

export const mineHandler = createHandler({
  run: ({ session }) => concernsRepository.mine(session.userId),
});
