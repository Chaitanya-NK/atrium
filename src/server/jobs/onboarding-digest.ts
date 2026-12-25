import type { DigestJoiner } from '@/emails/onboarding-digest-email';
import { emailDay } from '@/server/email/email-dates';

export interface DigestItem {
  joiner: string;
  start_date: string;
  title: string;
  due_date: string;
  late: boolean;
}

/** The digest's tasks, one panel per joiner, in the order they came (soonest start first). */
export function digestJoiners(items: readonly DigestItem[], today: string): DigestJoiner[] {
  const panels = new Map<string, DigestJoiner>();
  for (const item of items) {
    const heading = `${item.joiner} · ${
      item.start_date > today ? 'starts' : 'started'
    } ${emailDay(item.start_date)}`;
    const panel = panels.get(heading) ?? { heading, tasks: [] };
    panel.tasks.push({
      label: item.title,
      value: item.late ? `late since ${emailDay(item.due_date)}` : 'due today',
    });
    panels.set(heading, panel);
  }
  return [...panels.values()];
}
