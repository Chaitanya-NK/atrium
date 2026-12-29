import 'server-only';
import { callFn, execFn } from '@/server/db/call';
import {
  PEOPLE_LIMIT,
  RECORDS_PER_KIND,
  SUGGESTION_KEYS,
  type SuggestionKey,
} from '../constants/search.constants';
import {
  PersonRowSchema,
  RecentRowSchema,
  RecordRowSchema,
  SuggestionRowSchema,
  type AddRecentInput,
} from '../schemas/search.schema';

export const searchRepository = {
  async people(actorId: string, q: string) {
    return { people: await callFn('search_people', [actorId, q, PEOPLE_LIMIT], PersonRowSchema) };
  },

  async records(actorId: string, q: string) {
    return {
      records: await callFn('search_records', [actorId, q, RECORDS_PER_KIND], RecordRowSchema),
    };
  },

  async suggestions(actorId: string) {
    const rows = await callFn('search_suggestions', [actorId], SuggestionRowSchema);
    const known = (key: string): key is SuggestionKey =>
      (SUGGESTION_KEYS as readonly string[]).includes(key);
    return {
      suggestions: rows.flatMap((r) => (known(r.key) ? [{ key: r.key, count: r.count }] : [])),
    };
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
