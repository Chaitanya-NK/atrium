import { MOMENT_TOPIC_IN_TEXT } from '../constants/moments.constants';
import type { Moment } from '../schemas/moment.schema';
import type { BodyPart, LikedBySummary } from '../types/moment.types';

/** Splits post text into plain parts and #topic parts. */
export function splitBodyTopics(body: string): BodyPart[] {
  // With a capture group in the regex, split() keeps the matches: they land at the odd indexes.
  return body
    .split(MOMENT_TOPIC_IN_TEXT)
    .map((text, i) => ({ text, topic: i % 2 === 1 ? text.slice(1).toLowerCase() : null }))
    .filter((part) => part.text !== '');
}

/** "You, Vikram, Meera and 36 others": who to name, and how many to count. */
export function likedBySummary(
  moment: Pick<Moment, 'likedBy' | 'likedByMe' | 'likeCount'>,
): LikedBySummary {
  const named = moment.likedBy.length + (moment.likedByMe ? 1 : 0);
  return {
    includesMe: moment.likedByMe,
    names: moment.likedBy,
    others: Math.max(moment.likeCount - named, 0),
  };
}
