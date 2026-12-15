import type { MomentKind } from '../enums/moment.enums';

/** A piece of post text: plain text, or a #topic that can be clicked. */
export interface BodyPart {
  text: string;
  topic: string | null;
}

export interface LikedBySummary {
  includesMe: boolean;
  names: string[];
  others: number;
}

export type { UploadOptions } from '@/shared/lib/direct-upload';

/** What to open the composer with (e.g. "Happy birthday, Priya!", or kudos for someone). */
export interface ComposerDraft {
  body: string;
  taggedIds: string[];
  /** Start in this mode instead of a normal post. */
  kind?: MomentKind;
  /** With kind = Kudos: who the kudos is for. */
  kudosToId?: string;
}
