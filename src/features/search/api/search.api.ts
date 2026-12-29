import { httpClient } from '@/shared/lib/http-client';
import { SEARCH_ENDPOINTS } from '../constants/search.constants';
import {
  PeopleSchema,
  RecentSchema,
  RecordsSchema,
  SuggestionsSchema,
} from '../schemas/search.schema';
import { addRecentAction } from '../server/search.actions';

export const searchApi = {
  people: (q: string) => httpClient.get(SEARCH_ENDPOINTS.people, { q }, PeopleSchema),
  records: (q: string) => httpClient.get(SEARCH_ENDPOINTS.records, { q }, RecordsSchema),
  suggestions: () => httpClient.get(SEARCH_ENDPOINTS.suggestions, {}, SuggestionsSchema),
  recent: () => httpClient.get(SEARCH_ENDPOINTS.recent, {}, RecentSchema),
  addRecent: addRecentAction,
};
