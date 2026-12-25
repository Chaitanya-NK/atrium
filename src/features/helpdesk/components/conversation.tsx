'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { formatBytes } from '@kineticui/ui';
import { LockIcon, PaperclipIcon } from '@kineticui/icons';
import { PersonAvatar } from '@/features/people';
import { HELPDESK_ENDPOINTS } from '../constants/helpdesk.constants';
import { TicketMessageKind } from '../enums/helpdesk.enums';
import type { TicketMessage } from '../schemas/helpdesk.schema';

/** The messages on a ticket, oldest first. Internal notes stand out: dashed and amber. */
export function Conversation({
  messages,
  team,
}: {
  messages: readonly TicketMessage[];
  team: string;
}) {
  const t = useTranslations('helpdesk.ticket');
  const format = useFormatter();
  const when = (iso: string) =>
    format.dateTime(new Date(iso), {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    });

  return (
    <ol className="flex flex-col gap-3">
      {messages.map((m, i) => {
        const note = m.kind === TicketMessageKind.Note;
        return (
          <li
            key={m.id}
            className={`flex flex-col gap-2.5 rounded-2xl border p-4 ${note ? 'border-warning/50 bg-warning-soft border-dashed' : 'border-border bg-surface'}`}
          >
            <div className="flex flex-wrap items-center gap-2.5">
              {m.author ? (
                <PersonAvatar
                  id={m.author.id}
                  name={m.author.name}
                  photoVersion={m.author.photoVersion}
                  size="sm"
                />
              ) : null}
              <span className="font-semibold">{m.author?.name ?? t('someone')}</span>
              <span className="text-subtle flex items-center gap-1 text-xs">
                {note ? (
                  <>
                    <LockIcon size={11} aria-hidden /> {t('noteLabel', { team })}
                  </>
                ) : i === 0 ? (
                  t('openedThis')
                ) : m.fromTeam ? (
                  team
                ) : null}
              </span>
              <span className="flex-1" />
              <time className="text-subtle text-xs" dateTime={m.createdAt}>
                {when(m.createdAt)}
              </time>
            </div>
            <p className="text-sm leading-relaxed whitespace-pre-line">{m.body}</p>
            {m.attachments.length > 0 ? (
              <ul className="flex flex-wrap gap-2">
                {m.attachments.map((a) => (
                  <li key={a.id}>
                    <a
                      href={HELPDESK_ENDPOINTS.attachment(a.id)}
                      target="_blank"
                      rel="noreferrer"
                      className="border-border hover:border-border-strong flex items-center gap-2 rounded-lg border px-2.5 py-1 text-xs"
                    >
                      <PaperclipIcon size={12} aria-hidden />
                      <span className="max-w-[220px] truncate">{a.name}</span>
                      <span className="text-subtle">{formatBytes(a.size)}</span>
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
