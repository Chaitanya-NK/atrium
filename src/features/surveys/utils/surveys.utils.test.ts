import { describe, expect, it } from 'vitest';
import {
  answerRate,
  enpsBreakdown,
  exportTable,
  ratingAverage,
  daysBetween,
  isComplete,
  roundDates,
  toFormQuestion,
  toStoredQuestion,
} from './surveys.utils';

describe('survey dates', () => {
  it('counts days and lays out rounds', () => {
    expect(daysBetween('2027-01-04', '2027-01-15')).toBe(11);
    expect(roundDates('2027-01-04', 2, 5, 3)).toEqual([
      { opensOn: '2027-01-04', closesOn: '2027-01-08' },
      { opensOn: '2027-01-18', closesOn: '2027-01-22' },
      { opensOn: '2027-02-01', closesOn: '2027-02-05' },
    ]);
  });
});

describe('answers', () => {
  const qs = [
    { id: 'a', kind: 'enps' as const },
    { id: 'b', kind: 'multi' as const },
    { id: 'c', kind: 'comment' as const },
  ];
  it('needs everything but the comment', () => {
    expect(isComplete(qs, {})).toBe(false);
    expect(
      isComplete(qs, {
        a: { value: 0, choices: [], comment: '' },
        b: { value: null, choices: [1], comment: '' },
      }),
    ).toBe(true);
    expect(answerRate(31, 52)).toBe(60);
    expect(answerRate(3, 0)).toBe(0);
  });
});

describe('questions', () => {
  it('fills in what the form needs and stores only what the kind uses', () => {
    const labels = { low: 'Low', high: 'High' };
    expect(toFormQuestion({ kind: 'single', text: 'Pick', options: ['One'] }, labels)).toEqual({
      kind: 'single',
      text: 'Pick',
      low: '',
      high: '',
      options: ['One', ''],
    });
    expect(toFormQuestion({ kind: 'rating', text: 'Rate' }, labels).low).toBe('Low');
    expect(
      toStoredQuestion({
        kind: 'multi',
        text: ' Pick ',
        low: 'x',
        high: '',
        options: ['A', ' ', 'B'],
      }),
    ).toEqual({ kind: 'multi', text: 'Pick', low: null, high: null, options: ['A', 'B'] });
  });
});

describe('results', () => {
  it('scores eNPS, averages ratings and lays out the CSV', () => {
    // 2 detractors (0, 6), 1 passive (8), 2 promoters (9, 10)
    expect(enpsBreakdown([1, 0, 0, 0, 0, 0, 1, 0, 1, 1, 1])).toEqual({
      score: 0,
      promoters: 40,
      passives: 20,
      detractors: 40,
    });
    expect(enpsBreakdown(new Array(11).fill(0)).score).toBe(0);
    expect(ratingAverage([0, 0, 1, 1, 0])).toBe(3.5);
    expect(ratingAverage([0, 0, 0, 0, 0])).toBeNull();
    const qs = [
      { position: 1, kind: 'single' as const, text: 'Commute', options: ['Metro', 'Car'] },
      { position: 2, kind: 'multi' as const, text: 'Want', options: ['Desks', 'Lockers'] },
      { position: 3, kind: 'comment' as const, text: 'Else', options: [] },
    ];
    expect(exportTable(qs, [{ '1': 1, '2': [0, 1] }])).toEqual([
      ['Commute', 'Want', 'Else'],
      ['Car', 'Desks; Lockers', ''],
    ]);
  });
});
