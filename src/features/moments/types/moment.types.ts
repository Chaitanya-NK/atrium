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

export interface UploadOptions {
  /** Called with 0–100 as bytes are sent. */
  onProgress?: (percent: number) => void;
  /** Abort the upload, e.g. when the photo is removed. */
  signal?: AbortSignal;
}

/** Text and tags to open the composer with (e.g. "Happy birthday, Priya!"). */
export interface ComposerDraft {
  body: string;
  taggedIds: string[];
}
