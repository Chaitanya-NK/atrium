'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Select,
  Textarea,
  toast,
} from '@kineticui/ui';
import { ROUTES } from '@/shared/constants/routes';
import { BODY_MAX } from '../constants/helpdesk.constants';
import type { TicketTeam } from '../enums/helpdesk.enums';
import { useMoveTicket } from '../hooks/use-helpdesk';
import type { TicketCategory, TicketDetail } from '../schemas/helpdesk.schema';

interface MoveDialogProps {
  ticket: TicketDetail;
  categories: readonly TicketCategory[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Hand a ticket to another team: it gets their next number and lands in their queue. */
export function MoveDialog({ ticket, categories, open, onOpenChange }: MoveDialogProps) {
  const t = useTranslations('helpdesk.move');
  const tt = useTranslations('helpdesk.team');
  const tc = useTranslations('helpdesk.category');
  const router = useRouter();
  const move = useMoveTicket();
  const first = ticket.moveTeams[0] as TicketTeam;
  const [team, setTeam] = useState<TicketTeam>(first);
  const firstCategory = (tm: TicketTeam) => categories.find((c) => c.team === tm)?.id ?? '';
  const [categoryId, setCategoryId] = useState(firstCategory(first));
  const [note, setNote] = useState('');

  function chooseTeam(next: TicketTeam) {
    setTeam(next);
    setCategoryId(firstCategory(next));
  }

  async function submit() {
    const result = await move.mutateAsync({ ticketId: ticket.id, team, categoryId, note });
    if (!result.ok) {
      toast.error(t(`errors.${result.code}`));
      return;
    }
    toast.success(t('done', { team: tt(team), ref: result.data.ref }));
    onOpenChange(false);
    router.push(ROUTES.helpQueue);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>{t('title', { ref: ticket.ref })}</DialogTitle>
          <DialogDescription>{t('subtitle')}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            {t('team')}
            <Select
              aria-label={t('team')}
              value={team}
              onValueChange={(v) => chooseTeam(v as TicketTeam)}
              options={ticket.moveTeams.map((x) => ({ value: x, label: tt(x) }))}
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            {t('category')}
            <Select
              aria-label={t('category')}
              value={categoryId}
              onValueChange={setCategoryId}
              options={categories
                .filter((c) => c.team === team)
                .map((c) => ({
                  value: c.id,
                  label: tc(`${c.team}.${c.key}` as Parameters<typeof tc>[0]),
                }))}
            />
          </label>
        </div>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t('note')}
          <Textarea
            rows={3}
            maxLength={BODY_MAX}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t('notePlaceholder', { team: tt(team) })}
          />
          <span className="text-subtle text-xs font-normal">
            {t('noteHint', { team: tt(team) })}
          </span>
        </label>
        <div className="flex justify-end gap-3">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t('cancel')}
          </Button>
          <Button loading={move.isPending} onClick={submit}>
            {t('submit', { team: tt(team) })}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
