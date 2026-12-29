import { httpClient } from '@/shared/lib/http-client';
import { SEARCH_ENDPOINTS } from '../constants/search.constants';
import { PeopleSchema, RecentSchema } from '../schemas/search.schema';
import { addRecentAction } from '../server/search.actions';

export const searchApi = {
  people: (q: string) => httpClient.get(SEARCH_ENDPOINTS.people, { q }, PeopleSchema),
  recent: () => httpClient.get(SEARCH_ENDPOINTS.recent, {}, RecentSchema),
  addRecent: addRecentAction,
};
