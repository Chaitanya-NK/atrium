import { describe, expect, it } from 'vitest';
import { likedBySummary, splitBodyTopics } from './moment.utils';

describe('splitBodyTopics', () => {
  it('finds topics and keeps the text around them', () => {
    expect(splitBodyTopics('Shipped! #Launch today')).toEqual([
      { text: 'Shipped! ', topic: null },
      { text: '#Launch', topic: 'launch' },
      { text: ' today', topic: null },
    ]);
  });

  it('ignores a # inside a link', () => {
    expect(splitBodyTopics('see example.com/#pricing')).toEqual([
      { text: 'see example.com/#pricing', topic: null },
    ]);
  });
});

describe('likedBySummary', () => {
  it('counts the people it does not name', () => {
    expect(
      likedBySummary({ likedBy: ['Vikram', 'Meera'], likedByMe: false, likeCount: 38 }),
    ).toEqual({
      includesMe: false,
      names: ['Vikram', 'Meera'],
      others: 36,
    });
  });

  it('counts me as named', () => {
    expect(likedBySummary({ likedBy: ['Vikram'], likedByMe: true, likeCount: 2 }).others).toBe(0);
  });
});
