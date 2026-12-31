/** One event as an iCalendar file (RFC 5545): Google, Outlook and Apple calendars open it. */
export interface IcsEvent {
  uid: string;
  title: string;
  description: string;
  start: Date;
  end: Date;
  location: string | null;
  url: string | null;
  organiser: string;
  cancelled: boolean;
  /** When it last changed: calendars use it to replace an older copy. */
  updated: Date;
}

const stamp = (d: Date) =>
  d
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');

/** Commas, semicolons, backslashes and line breaks are escaped in text values. */
export function escapeIcs(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

/** Lines longer than 75 octets continue on the next line, which starts with a space. */
export function foldIcs(line: string): string {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const parts: string[] = [];
  let current = '';
  let size = 0;
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length;
    if (size + n > (parts.length === 0 ? 75 : 74)) {
      parts.push(current);
      current = '';
      size = 0;
    }
    current += ch;
    size += n;
  }
  parts.push(current);
  return parts.join('\r\n ');
}

export function buildIcs(e: IcsEvent, product = '-//Atrium//Events//EN'): string {
  const description = [e.description, e.url ? `Join: ${e.url}` : ''].filter(Boolean).join('\n\n');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${product}`,
    'CALSCALE:GREGORIAN',
    `METHOD:${e.cancelled ? 'CANCEL' : 'PUBLISH'}`,
    'BEGIN:VEVENT',
    `UID:${e.uid}`,
    `DTSTAMP:${stamp(e.updated)}`,
    `LAST-MODIFIED:${stamp(e.updated)}`,
    `DTSTART:${stamp(e.start)}`,
    `DTEND:${stamp(e.end)}`,
    `SUMMARY:${escapeIcs(e.title)}`,
    ...(description ? [`DESCRIPTION:${escapeIcs(description)}`] : []),
    ...(e.location
      ? [`LOCATION:${escapeIcs(e.location)}`]
      : e.url
        ? [`LOCATION:${escapeIcs(e.url)}`]
        : []),
    ...(e.url ? [`URL:${e.url}`] : []),
    `ORGANIZER;CN=${escapeIcs(e.organiser)}:mailto:noreply@atrium.invalid`,
    `STATUS:${e.cancelled ? 'CANCELLED' : 'CONFIRMED'}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.map(foldIcs).join('\r\n') + '\r\n';
}
