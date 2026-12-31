import { describe, expect, it } from 'vitest';
import { fullness, placeOf } from './events.utils';

const office = (n: string) => `${n} office`;

describe('placeOf', () => {
  it('says where', () => {
    expect(
      placeOf({ mode: 'in_person', venue: 'Terrace', location: 'Bengaluru' }, 'Online', office),
    ).toBe('Terrace, Bengaluru office');
    expect(placeOf({ mode: 'online', venue: null, location: null }, 'Online', office)).toBe(
      'Online',
    );
    expect(placeOf({ mode: 'both', venue: null, location: 'Pune' }, 'Online', office)).toBe(
      'Pune office · Online',
    );
  });
});

describe('fullness', () => {
  it('is a share of the limit', () => {
    expect(fullness({ capacity: 40, going: 31 })).toBe(78);
    expect(fullness({ capacity: 6, going: 6 })).toBe(100);
    expect(fullness({ capacity: null, going: 9 })).toBeNull();
  });
});
