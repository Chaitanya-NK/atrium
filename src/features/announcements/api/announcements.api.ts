import { httpClient } from '@/shared/lib/http-client';
import {
  ANNOUNCEMENTS_ENDPOINTS,
  type AnnouncementFilter,
} from '../constants/announcements.constants';
import {
  BannerSchema,
  ListSchema,
  OptionsSchema,
  ReachSchema,
  WaitingSchema,
} from '../schemas/announcements.schema';
import {
  closeBannerAction,
  confirmAnnouncementAction,
  deleteAnnouncementAction,
  openAnnouncementAction,
  saveAnnouncementAction,
} from '../server/announcements.actions';

export const announcementsApi = {
  list: (filter: AnnouncementFilter) =>
    httpClient.get(ANNOUNCEMENTS_ENDPOINTS.list, { filter }, ListSchema),
  banner: () => httpClient.get(ANNOUNCEMENTS_ENDPOINTS.banner, {}, BannerSchema),
  options: () => httpClient.get(ANNOUNCEMENTS_ENDPOINTS.options, {}, OptionsSchema),
  reach: (groups: string) => httpClient.get(ANNOUNCEMENTS_ENDPOINTS.reach, { groups }, ReachSchema),
  waiting: (id: string) => httpClient.get(ANNOUNCEMENTS_ENDPOINTS.waiting(id), {}, WaitingSchema),
  save: saveAnnouncementAction,
  remove: deleteAnnouncementAction,
  open: openAnnouncementAction,
  confirm: confirmAnnouncementAction,
  closeBanner: closeBannerAction,
};
