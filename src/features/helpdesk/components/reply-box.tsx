'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button, Tabs, TabsList, TabsTrigger, Textarea, toast } from '@kineticui/ui';
import { firstName } from '@/shared/utils/string.utils';
import { BODY_MAX } from '../constants/helpdesk.constants';
import { TicketMessageKind, TicketStatus } from '../enums/helpdesk.enums';
import { useAttachments } from '../hooks/use-attachments';
import { useReply } from '../hooks/use-helpdesk';
import type { TicketDetail } from '../schemas/helpdesk.schema';
import { AttachmentPicker } from './attachment-picker';

type ReplyStatus = TicketStatus.InProgress | TicketStatus.Waiting | TicketStatus.Resolved | null;

/**
 * Write on a ticket. The team can switch to an internal note, and send a reply that also asks
 * the person something (waiting) or resolves it.
 */
export function ReplyBox({ ticket }: { ticket: TicketDetail }) {
  const t = useTranslations('helpdesk.reply');
  const reply = useReply();
  const picker = useAttachments();
  const [kind, setKind] = useState(TicketMessageKind.Reply);
  const [body, setBody] = useState('');
  const [sending, setSending] = useState<string | null>(null);
  const name = firstName(ticket.requester.name);
  const agent = ticket.isAgent && !ticket.isRequester;
  const note = kind === TicketMessageKind.Note;

  async function send(status: ReplyStatus, label: string) {
    if (!body.trim()) {
      toast.error(t('empty'));
      return;
    }
    setSending(label);
    const result = await reply.mutateAsync({
      ticketId: ticket.id,
      kind,
      body: body.trim(),
      status: note ? null : status,
      files: picker.ready,
    });
    setSending(null);
    if (!result.ok) {
      toast.error(t(`errors.${result.code}`));
      return;
    }
    setBody('');
    picker.reset();
    toast.success(
      note
        ? t('noteAdded')
        : status === TicketStatus.Resolved
          ? t('sentResolved')
          : status === TicketStatus.Waiting
            ? t('sentWaiting', { name })
            : t('sent'),
    );
  }

  return (
    <section
      aria-label={t('label')}
      className={`flex flex-col gap-3 rounded-2xl border p-4 ${note ? 'border-warning/50 bg-warning-soft border-dashed' : 'border-border bg-surface'}`}
    >
      {agent ? (
        <Tabs
          defaultValue={TicketMessageKind.Reply}
          value={kind}
          onValueChange={(v) => setKind(v as TicketMessageKind)}
          variant="pill"
        >
          <TabsList aria-label={t('kindLabel')}>
            <TabsTrigger value={TicketMessageKind.Reply}>{t('toPerson', { name })}</TabsTrigger>
            <TabsTrigger value={TicketMessageKind.Note}>{t('note')}</TabsTrigger>
          </TabsList>
        </Tabs>
      ) : null}
      <Textarea
        aria-label={note ? t('note') : t('label')}
        rows={4}
        maxLength={BODY_MAX}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder={
          note
            ? t('notePlaceholder')
            : agent
              ? t('replyPlaceholder', { name })
              : t('ownPlaceholder')
        }
      />
      <AttachmentPicker picker={picker} />
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-subtle min-w-[200px] flex-1 text-xs">
          {note ? t('noteHint', { name }) : agent ? t('replyHint', { name }) : t('ownHint')}
        </span>
        {agent && !note ? (
          <>
            <Button
              variant="outline"
              size="sm"
              loading={sending === 'waiting'}
              disabled={sending !== null || picker.busy}
              onClick={() => send(TicketStatus.Waiting, 'waiting')}
            >
              {t('sendWaiting')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              loading={sending === 'resolve'}
              disabled={sending !== null || picker.busy}
              onClick={() => send(TicketStatus.Resolved, 'resolve')}
            >
              {t('sendResolve')}
            </Button>
          </>
        ) : null}
        <Button
          size="sm"
          loading={sending === 'send'}
          disabled={sending !== null || picker.busy}
          onClick={() => send(null, 'send')}
        >
          {note ? t('addNote') : t('send')}
        </Button>
      </div>
    </section>
  );
}
