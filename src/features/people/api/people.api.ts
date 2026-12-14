import { httpClient } from '@/shared/lib/http-client';
import { PEOPLE_ENDPOINTS } from '../constants/people.constants';
import {
  DirectoryPageSchema,
  PersonOptionSchema,
  PersonProfileSchema,
  type DirectoryQuery,
} from '../schemas/people.schema';
import z from 'zod';

export const peopleApi = {
  getDirectory: (query: DirectoryQuery) =>
    httpClient.get(PEOPLE_ENDPOINTS.directory, query, DirectoryPageSchema),
  getProfile: (id: string) => httpClient.get(PEOPLE_ENDPOINTS.profile(id), {}, PersonProfileSchema),
  getOptions: () => httpClient.get(PEOPLE_ENDPOINTS.options, {}, z.array(PersonOptionSchema)),
};
