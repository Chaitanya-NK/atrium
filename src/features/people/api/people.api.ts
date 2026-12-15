import { httpClient } from '@/shared/lib/http-client';
import { PEOPLE_ENDPOINTS } from '../constants/people.constants';
import {
  DirectoryPageSchema,
  HistoryEntrySchema,
  MyProfileSchema,
  PersonOptionSchema,
  PersonProfileSchema,
  ProfileDetailsSchema,
  ProfileMomentsPageSchema,
  type ProfileMomentsCursor,
  ProfileOverviewSchema,
  SkillOptionSchema,
  type DirectoryQuery,
} from '../schemas/people.schema';
import z from 'zod';

export const peopleApi = {
  getDirectory: (query: DirectoryQuery) =>
    httpClient.get(PEOPLE_ENDPOINTS.directory, query, DirectoryPageSchema),
  getProfile: (id: string) => httpClient.get(PEOPLE_ENDPOINTS.profile(id), {}, PersonProfileSchema),
  getOptions: () => httpClient.get(PEOPLE_ENDPOINTS.options, {}, z.array(PersonOptionSchema)),
  getMine: () => httpClient.get(PEOPLE_ENDPOINTS.mine, {}, MyProfileSchema),
  getDetails: (id: string) =>
    httpClient.get(PEOPLE_ENDPOINTS.details(id), {}, ProfileDetailsSchema),
  getHistory: (id: string) =>
    httpClient.get(PEOPLE_ENDPOINTS.history(id), {}, z.array(HistoryEntrySchema)),
  getMoments: (id: string, cursor: ProfileMomentsCursor | null) =>
    httpClient.get(
      PEOPLE_ENDPOINTS.moments(id),
      cursor ? { before: cursor.createdAt, beforeId: cursor.id } : {},
      ProfileMomentsPageSchema,
    ),
  searchSkills: (q: string) =>
    httpClient.get(PEOPLE_ENDPOINTS.skills, q ? { q } : {}, z.array(SkillOptionSchema)),
  getOverview: (id: string) =>
    httpClient.get(PEOPLE_ENDPOINTS.overview(id), {}, ProfileOverviewSchema),
};
