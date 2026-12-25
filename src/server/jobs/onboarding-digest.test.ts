import { describe, expect, it } from 'vitest';
import { digestJoiners } from './onboarding-digest';

describe('digestJoiners', () => {
  it('makes one panel per joiner, saying what is due today and what is late', () => {
    const panels = digestJoiners(
      [
        {
          joiner: 'Arnav Mehta',
          start_date: '2026-12-26',
          title: 'Laptop',
          due_date: '2026-12-24',
          late: true,
        },
        {
          joiner: 'Kabir Sethi',
          start_date: '2026-12-13',
          title: 'Pair up',
          due_date: '2026-12-25',
          late: false,
        },
        {
          joiner: 'Arnav Mehta',
          start_date: '2026-12-26',
          title: 'Access card',
          due_date: '2026-12-25',
          late: false,
        },
      ],
      '2026-12-25',
    );
    expect(panels).toEqual([
      {
        heading: 'Arnav Mehta · starts Sat 26 Dec',
        tasks: [
          { label: 'Laptop', value: 'late since Thu 24 Dec' },
          { label: 'Access card', value: 'due today' },
        ],
      },
      {
        heading: 'Kabir Sethi · started Sun 13 Dec',
        tasks: [{ label: 'Pair up', value: 'due today' }],
      },
    ]);
  });
});
