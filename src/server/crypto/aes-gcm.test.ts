import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { openWith, sealWith } from './aes-gcm';

describe('bank cipher', () => {
  const key = randomBytes(32);

  it('opens what it sealed, with a new IV each time', () => {
    const a = sealWith(key, '50100123454821');
    const b = sealWith(key, '50100123454821');
    expect(a).toMatch(/^v1:[A-Za-z0-9+/=]+$/);
    expect(a).not.toBe(b);
    expect(openWith(key, a)).toBe('50100123454821');
  });

  it('refuses another key and a changed cipher', () => {
    const sealed = sealWith(key, '50100123454821');
    expect(() => openWith(randomBytes(32), sealed)).toThrow();
    const raw = Buffer.from(sealed.slice(3), 'base64');
    raw[raw.length - 1] = (raw[raw.length - 1] ?? 0) ^ 1;
    expect(() => openWith(key, `v1:${raw.toString('base64')}`)).toThrow();
    expect(() => openWith(key, 'v1:ZGVtbw==')).toThrow();
  });
});
