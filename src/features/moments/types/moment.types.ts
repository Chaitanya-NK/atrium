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

/** Text and tags to open the composer with (e.g. "Happy birthday, Priya!"). */
export interface ComposerDraft {
  body: string;
  taggedIds: string[];
}
