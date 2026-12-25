'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button, ConfirmDialog, Rating, Textarea, toast } from '@kineticui/ui';
import { TicketStatus } from '../enums/helpdesk.enums';
import { useRate, useReopen } from '../hooks/use-helpdesk';
import type { TicketDetail } from '../schemas/helpdesk.schema';

/** For the person who raised a resolved ticket: rate how it went, or say it isn't sorted. */
export function RatingCard({ ticket, team }: { ticket: TicketDetail; team: string }) {
  const t = useTranslations('helpdesk.rate');
  const rate = useRate();
  const reopen = useReopen();
  const [stars, setStars] = useState(ticket.rating ?? 0);
  const [comment, setComment] = useState(ticket.ratingComment ?? '');
  const resolved = ticket.status === TicketStatus.Resolved;

  async function save() {
    const result = await rate.mutateAsync({ ticketId: ticket.id, rating: stars, comment });
    if (result.ok) toast.success(t('thanks'));
    else toast.error(t(`errors.${result.code}`));
  }

  async function handleReopen() {
    const result = await reopen.mutateAsync({ ticketId: ticket.id });
    if (result.ok) toast.success(t('reopened', { team }));
    else toast.error(t('reopenFailed'));
  }

  return (
    <section
      aria-labelledby="rate-ticket"
      className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-4"
    >
      <h2 id="rate-ticket" className="font-semibold">
        {ticket.rating ? t('ratedTitle') : t('title', { team })}
      </h2>
      <Rating
        aria-label={t('stars')}
        value={stars}
        onValueChange={setStars}
        labels={[t('labels.1'), t('labels.2'), t('labels.3'), t('labels.4'), t('labels.5')]}
      />
      <Textarea
        aria-label={t('comment')}
        rows={2}
        maxLength={500}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder={t('commentPlaceholder')}
      />
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-subtle min-w-[200px] flex-1 text-xs">{t('hint', { team })}</span>
        {resolved ? (
          <ConfirmDialog
            trigger={
              <Button variant="ghost" size="sm">
                {t('reopen')}
              </Button>
            }
            title={t('reopenTitle')}
            description={t('reopenBody', { team })}
            confirmLabel={t('reopenConfirm')}
            cancelLabel={t('cancel')}
            onConfirm={handleReopen}
          />
        ) : null}
        <Button size="sm" disabled={stars === 0} loading={rate.isPending} onClick={save}>
          {ticket.rating ? t('update') : t('send')}
        </Button>
      </div>
    </section>
  );
}
