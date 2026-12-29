import { describe, expect, it } from 'vitest';
import { meetingLogo } from './brand-logos';
import { SimpleIconsGooglemeet } from './SimpleIconsGooglemeet';
import { SimpleIconsMicrosoftteams } from './SimpleIconsMicrosoftteams';
import { SimpleIconsZoom } from './SimpleIconsZoom';

describe('meetingLogo', () => {
  it('knows Meet, Zoom (any subdomain) and Teams', () => {
    expect(meetingLogo('https://meet.google.com/abc-defg-hij')).toBe(SimpleIconsGooglemeet);
    expect(meetingLogo('https://lumen.zoom.us/j/123')).toBe(SimpleIconsZoom);
    expect(meetingLogo('https://teams.microsoft.com/l/meetup-join/x')).toBe(
      SimpleIconsMicrosoftteams,
    );
  });
  it('has nothing for other links, look-alikes or junk', () => {
    expect(meetingLogo('https://whereby.com/rahul')).toBeNull();
    expect(meetingLogo('https://notzoom.us/j/1')).toBeNull();
    expect(meetingLogo('not a url')).toBeNull();
  });
});
