import { WORDS_PER_MINUTE } from '../constants/knowledge.constants';

/** Minutes to read, at least one. */
export function readingMinutes(words: number): number {
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}

/** Share of votes that said helpful, as a whole percent (null without votes). */
export function helpfulShare(helpful: number, total: number): number | null {
  return total > 0 ? Math.round((100 * helpful) / total) : null;
}
