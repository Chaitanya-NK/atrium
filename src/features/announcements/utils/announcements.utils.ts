import type { AudienceKind } from '../constants/announcements.constants';

/** "department:<uuid>,team:<uuid>" ⇄ [{kind, id}]: how a choice of groups travels in a URL. */
export function encodeGroups(groups: readonly { kind: AudienceKind; id: string }[]): string {
  return groups.map((g) => `${g.kind}:${g.id}`).join(',');
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function decodeGroups(text: string | undefined): { kind: AudienceKind; id: string }[] {
  if (!text) return [];
  return text.split(',').flatMap((part) => {
    const [kind, id] = part.split(':');
    if ((kind === 'department' || kind === 'location' || kind === 'team') && id && UUID.test(id)) {
      return [{ kind, id }];
    }
    return [];
  });
}

/** The first line, for the bell and the banner. */
export function firstLine(body: string): string {
  return (
    body
      .split('\n')
      .map((l) => l.trim())
      .find(Boolean) ?? ''
  );
}
