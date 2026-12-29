import 'server-only';
import { z } from 'zod';
import { callFn, execFn, jsonArg } from '@/server/db/call';
import type { AnnouncementFilter, AudienceKind } from '../constants/announcements.constants';
import {
  AnnouncementRowSchema,
  BannerRowSchema,
  OptionSchema,
  WaitingRowSchema,
  type AnnouncementFormValues,
} from '../schemas/announcements.schema';

export const announcementsRepository = {
  async list(actorId: string, filter: AnnouncementFilter, canManage: boolean) {
    const announcements = await callFn('ann_list', [actorId, filter], AnnouncementRowSchema);
    return { announcements, canManage };
  },

  async banner(actorId: string) {
    const [banner] = await callFn('ann_banner', [actorId], BannerRowSchema);
    return { banner: banner ?? null };
  },

  async options(actorId: string) {
    return { options: await callFn('ann_audience_options', [actorId], OptionSchema) };
  },

  async reach(actorId: string, groups: { kind: AudienceKind; id: string }[]) {
    const [row] = await callFn(
      'ann_reach',
      [actorId, groups.length === 0, jsonArg(groups)],
      z.object({ people: z.number().int() }),
    );
    return { people: row?.people ?? 0 };
  },

  async waiting(actorId: string, id: string) {
    return { people: await callFn('ann_waiting_people', [actorId, id], WaitingRowSchema) };
  },

  async save(actorId: string, v: AnnouncementFormValues): Promise<string> {
    const [row] = await callFn(
      'ann_save',
      [
        actorId,
        v.id,
        v.title,
        v.body,
        v.audienceAll,
        jsonArg(v.audienceAll ? [] : v.audience),
        v.later ? v.publishAt : null,
        v.endsOn,
        v.pinned,
        v.needsAck,
        v.emailAll,
        v.draft,
      ],
      z.object({ id: z.uuid() }),
    );
    if (!row) throw new Error('ann_save returned no row');
    return row.id;
  },

  remove: (actorId: string, id: string) => execFn('ann_delete', [actorId, id]),
  open: (actorId: string, id: string) => execFn('ann_open', [actorId, id]),
  confirm: (actorId: string, id: string) => execFn('ann_confirm', [actorId, id]),
  closeBanner: (actorId: string, id: string) => execFn('ann_close_banner', [actorId, id]),
};
