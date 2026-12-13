import 'server-only';
import { createHandler } from '@/server/http/handler';
import { DirectoryQuerySchema } from '../schemas/people.schema';
import { peopleRepository } from './people.repository';

export const getDirectoryHandler = createHandler({
  query: DirectoryQuerySchema,
  run: ({ session, query }) => peopleRepository.listDirectory(session.userId, query),
});
