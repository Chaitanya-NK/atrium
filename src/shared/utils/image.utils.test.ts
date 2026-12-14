import { describe, expect, it } from 'vitest';
import { dataUrlToFile } from './image.utils';

describe('dataUrlToFile', () => {
  it('decodes the bytes and keeps the type', async () => {
    const file = dataUrlToFile('data:text/plain;base64,aGk=', 'note.txt'); // "hi"
    expect(file.type).toBe('text/plain');
    expect(file.name).toBe('note.txt');
    expect(await file.text()).toBe('hi');
  });
});
