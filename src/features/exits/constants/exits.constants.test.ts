import { describe, expect, it } from 'vitest';
import { unknownFields } from '@/shared/utils/letters';
import { DEFAULT_TEMPLATES, LETTER_FIELDS } from './exits.constants';

describe('DEFAULT_TEMPLATES', () => {
  it('uses only fields Atrium fills in', () => {
    for (const t of Object.values(DEFAULT_TEMPLATES)) {
      expect(unknownFields(t.heading + t.body, LETTER_FIELDS)).toEqual([]);
    }
  });
});
