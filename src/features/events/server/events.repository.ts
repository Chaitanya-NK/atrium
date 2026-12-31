import 'server-only';
import { z } from 'zod';
import { callFn, execFn, jsonArg } from '@/server/db/call';
import type { EventWhen } from '../constants/events.constants';
import {
  AttendeeRowSchema,
  EventRowSchema,
  GoingRowSchema,
  PhotoPostRowSchema,
  type AnswerInput,
  type EventFormValues,
} from '../schemas/events.schema';

export const eventsRepository = {
  async list(actorId: string, when: EventWhen, canManage: boolean) {
    return { events: await callFn('ev_list', [actorId, when], EventRowSchema), canManage };
  },
  async going(actorId: string, id: string) {
    return { people: await callFn('ev_going', [actorId, id], GoingRowSchema) };
  },
  async attendees(actorId: string, id: string) {
    return { attendees: await callFn('ev_attendees', [actorId, id], AttendeeRowSchema) };
  },
  async photoPosts(actorId: string) {
    return { posts: await callFn('ev_photo_posts', [actorId], PhotoPostRowSchema) };
  },
  async answer(actorId: string, input: AnswerInput) {
    const [row] = await callFn(
      'ev_answer',
      [actorId, input.id, input.answer, input.note],
      z.object({ has_place: z.boolean(), place: z.number().int().nullable() }),
    );
    return { hasPlace: row?.has_place ?? false, place: row?.place ?? null };
  },
  async save(actorId: string, v: EventFormValues): Promise<string> {
    const [row] = await callFn(
      'ev_save',
      [
        actorId,
        v.id,
        v.title,
        v.about,
        v.startsAt,
        v.endsAt,
        v.replyBy,
        v.mode,
        v.mode === 'online' ? null : v.locationId,
        v.venue,
        v.meetingUrl,
        v.capacity === '' ? null : Number(v.capacity),
        v.audienceAll,
        jsonArg(v.audienceAll ? [] : v.audience),
        v.emailAll,
      ],
      z.object({ id: z.uuid() }),
    );
    if (!row) throw new Error('ev_save returned no row');
    return row.id;
  },
  cancel: (actorId: string, id: string) => execFn('ev_cancel', [actorId, id]),
  linkPhotos: (actorId: string, id: string, momentId: string | null) =>
    execFn('ev_link_photos', [actorId, id, momentId]),
};
