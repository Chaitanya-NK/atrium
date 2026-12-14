import { describe, expect, it } from 'vitest';
import { avatarColor } from './avatar.utils';

describe('avatarColor', () => {
  it('always gives the same person the same colour', () => {
    expect(avatarColor('4f6c-…-id')).toBe(avatarColor('4f6c-…-id'));
  });
});
