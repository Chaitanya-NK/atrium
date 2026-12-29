import { describe, expect, it } from 'vitest';
import { matchScore, parseQuery, rank } from './search.utils';

describe('parseQuery', () => {
  it('reads the prefixes', () => {
    expect(parseQuery('@ne')).toEqual({ mode: 'people', text: 'ne' });
    expect(parseQuery(' > leave ')).toEqual({ mode: 'actions', text: 'leave' });
    expect(parseQuery('priya ')).toEqual({ mode: 'all', text: 'priya' });
    expect(parseQuery('#IT-21')).toEqual({ mode: 'records', text: 'IT-21' });
  });
});

describe('matchScore', () => {
  it('needs every word to start a word', () => {
    expect(matchScore('leave', 'Apply for leave')).toBe(2);
    expect(matchScore('apply', 'Apply for leave')).toBe(3);
    expect(matchScore('eave', 'Apply for leave')).toBe(0);
    expect(matchScore('holiday', 'Apply for leave', ['holiday', 'vacation'])).toBe(1);
    expect(matchScore('', 'Anything')).toBe(1);
  });

  it('ignores accents and case', () => {
    expect(matchScore('resume', 'Résumé upload')).toBe(3);
  });
});

describe('rank', () => {
  it('puts the best matches first and drops the rest', () => {
    const items = ['Team calendar', 'My team', 'Teams', 'Holidays'];
    expect(rank(items, 'team', (s) => [s, []])).toEqual(['Team calendar', 'Teams', 'My team']);
  });
});
