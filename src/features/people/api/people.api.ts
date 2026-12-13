import { httpClient } from '@/shared/lib/http-client';
import { PEOPLE_ENDPOINTS } from '../constants/people.constants';
import {
  DirectoryPageSchema,
  PersonProfileSchema,
  type DirectoryQuery,
} from '../schemas/people.schema';

export const peopleApi = {
  getDirectory: (query: DirectoryQuery) =>
    httpClient.get(PEOPLE_ENDPOINTS.directory, query, DirectoryPageSchema),
  getProfile: (id: string) => httpClient.get(PEOPLE_ENDPOINTS.profile(id), {}, PersonProfileSchema),
};
