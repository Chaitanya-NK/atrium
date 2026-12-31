import { describe, expect, it } from 'vitest';
import { fileProblem, normalCode } from './concerns.utils';

describe('case codes', () => {
  it('takes a code typed any way', () => {
    expect(normalCode('RC-7Q4M-9KX2-HB6T')).toBe('7Q4M9KX2HB6T');
    expect(normalCode(' rc 7q4m 9kx2 hb6t ')).toBe('7Q4M9KX2HB6T');
    expect(normalCode('7Q4M9KX2HB6T')).toBe('7Q4M9KX2HB6T');
  });
  it('turns down what cannot be a code', () => {
    expect(normalCode('RC-7Q4M-9KX2')).toBeNull();
    expect(normalCode('RC-0O1I-9KX2-HB6T')).toBeNull(); // 0, O, 1 and I are never used
  });
});

describe('evidence', () => {
  it('checks type, size and how many', () => {
    expect(fileProblem({ type: 'image/png', size: 1000 }, 0)).toBeNull();
    expect(fileProblem({ type: 'application/zip', size: 1000 }, 0)).toBe('type');
    expect(fileProblem({ type: 'image/png', size: 30 * 1024 * 1024 }, 0)).toBe('size');
    expect(fileProblem({ type: 'image/png', size: 1000 }, 10)).toBe('count');
  });
});
