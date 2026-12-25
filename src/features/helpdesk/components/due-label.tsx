'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { DueKind, dueInfo } from '../utils/helpdesk.utils';
import type { TicketStatus } from '../enums/helpdesk.enums';

interface DueLabelProps {
  ticket: { status: TicketStatus; firstRepliedAt: string | null; replyDue: string; fixDue: string };
  now: Date;
}

/** "in 3h" or "2h late", and under it what's due: first reply or fix. */
export function DueLabel({ ticket, now }: DueLabelProps) {
  const t = useTranslations('helpdesk.due');
  const format = useFormatter();
  const due = dueInfo(ticket, now);
  if (due.kind === DueKind.Done) return <span className="text-subtle">—</span>;
  if (due.kind === DueKind.Paused) {
    return (
      <span className="flex flex-col">
        <span className="text-subtle text-sm">{t('paused')}</span>
        <span className="text-subtle text-xs">{t('pausedHint')}</span>
      </span>
    );
  }
  const at = new Date(due.at ?? 0);
  return (
    <span className="flex flex-col">
      <span className={`text-sm ${due.late ? 'text-danger font-medium' : ''}`}>
        {due.late
          ? t('late', { when: format.relativeTime(at, now) })
          : format.relativeTime(at, now)}
      </span>
      <span className="text-subtle text-xs">{t(due.kind)}</span>
    </span>
  );
}
