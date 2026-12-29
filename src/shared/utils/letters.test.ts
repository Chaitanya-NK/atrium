import { describe, expect, it } from 'vitest';
import {
  exitReasonSentence,
  fillLetter,
  letterDate,
  pronounsOf,
  unknownFields,
  type LetterPerson,
} from './letters';

const varun: LetterPerson = {
  name: 'Varun Chatterjee',
  empCode: 'LUM031',
  title: 'Account Executive',
  department: 'Sales',
  joinDate: '2023-11-06',
  lastDay: '2027-01-04',
  exitReason: 'resigned',
  pronouns: 'he/him',
};

const BODY =
  'This is to confirm that {name} (employee ID {employee_id}) worked with us as {title} in the {department} team from {join_date} to {last_day}.\n\n' +
  '{exit_reason} {first_name} has been relieved of {his_her} duties.\n\nWe wish {him_her} well.';

describe('letterDate', () => {
  it('writes the day out the Indian way', () => {
    expect(letterDate('2023-11-06')).toBe('6 November 2023');
  });
});

describe('pronounsOf', () => {
  it('follows the profile, else they/them', () => {
    expect(pronounsOf('He/Him')).toEqual({ hisHer: 'his', himHer: 'him' });
    expect(pronounsOf('she / her')).toEqual({ hisHer: 'her', himHer: 'her' });
    expect(pronounsOf('they/them')).toEqual({ hisHer: 'their', himHer: 'them' });
    expect(pronounsOf(null)).toEqual({ hisHer: 'their', himHer: 'them' });
  });
});

describe('exitReasonSentence', () => {
  it('says nothing about being let go', () => {
    expect(exitReasonSentence('Varun', 'resigned')).toMatch(/^Varun resigned/);
    expect(exitReasonSentence('Lucas', 'end_of_contract')).toBe(
      "Lucas' contract came to its planned end.",
    );
    expect(exitReasonSentence('Varun', 'let_go')).toBe('');
  });
});

describe('fillLetter', () => {
  it('fills every field and splits paragraphs on blank lines', () => {
    const letter = fillLetter('Relieving letter', BODY, varun);
    expect(letter.heading).toBe('Relieving letter');
    expect(letter.paragraphs).toEqual([
      'This is to confirm that Varun Chatterjee (employee ID LUM031) worked with us as Account Executive in the Sales team from 6 November 2023 to 4 January 2027.',
      'Varun resigned, and we accepted the resignation. Varun has been relieved of his duties.',
      'We wish him well.',
    ]);
  });

  it('closes the gap an empty reason leaves, and keeps unknown fields visible', () => {
    const letter = fillLetter('Hi {nick}', BODY, {
      ...varun,
      exitReason: 'let_go',
      pronouns: null,
    });
    expect(letter.heading).toBe('Hi {nick}');
    expect(letter.paragraphs[1]).toBe('Varun has been relieved of their duties.');
  });
});

describe('unknownFields', () => {
  it('lists the fields not in the known set, once each', () => {
    expect(unknownFields('Hi {nick} {name} {nick}', ['name'])).toEqual(['nick']);
  });
});
