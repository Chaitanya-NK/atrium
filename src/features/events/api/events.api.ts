import { httpClient } from '@/shared/lib/http-client';
import { EVENTS_ENDPOINTS, type EventWhen } from '../constants/events.constants';
import {
  AttendeesSchema,
  GoingSchema,
  ListSchema,
  PhotoPostsSchema,
} from '../schemas/events.schema';
import {
  answerEventAction,
  cancelEventAction,
  linkPhotosAction,
  saveEventAction,
} from '../server/events.actions';

export const eventsApi = {
  list: (when: EventWhen) => httpClient.get(EVENTS_ENDPOINTS.list, { when }, ListSchema),
  going: (id: string) => httpClient.get(EVENTS_ENDPOINTS.going(id), {}, GoingSchema),
  attendees: (id: string) => httpClient.get(EVENTS_ENDPOINTS.attendees(id), {}, AttendeesSchema),
  photoPosts: () => httpClient.get(EVENTS_ENDPOINTS.photoPosts, {}, PhotoPostsSchema),
  answer: answerEventAction,
  save: saveEventAction,
  cancel: cancelEventAction,
  linkPhotos: linkPhotosAction,
};
