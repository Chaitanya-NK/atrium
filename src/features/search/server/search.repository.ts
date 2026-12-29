import 'server-only';
import { callFn, execFn } from '@/server/db/call';
import { PEOPLE_LIMIT } from '../constants/search.constants';
import { PersonRowSchema, RecentRowSchema, type AddRecentInput } from '../schemas/search.schema';

export const searchRepository = {
  async people(actorId: string, q: string) {
    return { people: await callFn('search_people', [actorId, q, PEOPLE_LIMIT], PersonRowSchema) };
  },

  async recent(actorId: string) {
    return { recent: await callFn('search_recent_list', [actorId], RecentRowSchema) };
  },

  addRecent(actorId: string, input: AddRecentInput): Promise<void> {
    return execFn('search_recent_add', [
      actorId,
      input.kind,
      input.ref,
      input.label,
      input.detail,
      input.href,
    ]);
  },
};
