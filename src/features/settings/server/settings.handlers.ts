import 'server-only';
import { createHandler } from '@/server/http/handler';
import { settingsRepository } from './settings.repository';

export const signInHandler = createHandler({
  run: ({ session }) => settingsRepository.signIn(session.userId, session.sessionId),
});
