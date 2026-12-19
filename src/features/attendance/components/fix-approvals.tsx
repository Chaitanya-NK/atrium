'use client';

import { useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  Textarea,
  toast,
} from '@kineticui/ui';
import { PersonAvatar } from '@/features/people';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import { FIX_NOTE_MAX } from '../constants/attendance.constants';
import { useDecideFix, useFixApprovals } from '../hooks/use-attendance';
import type { FixApproval } from '../schemas/attendance.schema';

/** Attendance fixes waiting for this person, on the Approvals page. */
export function FixApprovals() {
  const t = useTranslations('attendance.approvals');
  const format = useFormatter();
  const approvals = useFixApprovals();
  const decide = useDecideFix();
  const [rejecting, setRejecting] = useState<FixApproval | null>(null);
  const [note, setNote] = useState('');

  const day = (value: string) =>
    format.dateTime(parseDateOnly(value), {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      timeZone: DATE_ONLY_TIME_ZONE,
    });
  const time = (moment: string) =>
    format.dateTime(new Date(moment), {
      hour: 'numeric',
      minute: '2-digit',
      timeZone: APP_TIME_ZONE,
    });

  async function handle(fix: FixApproval, decision: 'approve' | 'reject', reason?: string) {
    const result = await decide.mutateAsync({ fixId: fix.id, decision, note: reason });
    if (result.ok) {
      toast.success(
        t(decision === 'approve' ? 'approved' : 'rejected', { name: fix.employeeName }),
      );
      setRejecting(null);
      setNote('');
    } else {
      toast.error(t(`errors.${result.code}`));
    }
  }

  const list = approvals.data?.approvals ?? [];

  return (
    <section aria-label={t('title')} className="flex flex-col gap-3">
      <h2 className="font-display text-lg font-semibold">{t('title')}</h2>
      {list.length === 0 ? (
        <p className="text-subtle text-sm">{approvals.isPending ? '…' : t('none')}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {list.map((fix) => (
            <li
              key={fix.id}
              className="border-border bg-surface flex flex-wrap items-center gap-4 rounded-2xl border p-4"
            >
              <PersonAvatar
                id={fix.employeeId}
                name={fix.employeeName}
                photoVersion={fix.photoVersion}
                size="md"
              />
              <div className="min-w-[240px] flex-1">
                <p className="text-sm">
                  <span className="font-semibold">{fix.employeeName}</span> · {day(fix.day)}
                </p>
                <p className="text-muted text-sm">
                  {t('asks', {
                    from: time(fix.clockIn),
                    to: time(fix.clockOut),
                    mode: t(`mode.${fix.mode}`),
                  })}
                  {' · '}
                  {fix.recordedIn
                    ? t('recorded', {
                        from: time(fix.recordedIn),
                        to: fix.recordedOut ? time(fix.recordedOut) : t('noOut'),
                      })
                    : t('nothingRecorded')}
                </p>
                <p className="text-subtle mt-1 text-xs">“{fix.reason}”</p>
              </div>
              <Button variant="outline" size="sm" onClick={() => setRejecting(fix)}>
                {t('reject')}
              </Button>
              <Button
                size="sm"
                loading={
                  decide.isPending &&
                  decide.variables?.fixId === fix.id &&
                  decide.variables.decision === 'approve'
                }
                onClick={() => void handle(fix, 'approve')}
              >
                {t('approve')}
              </Button>
            </li>
          ))}
        </ul>
      )}

      <Dialog
        open={rejecting !== null}
        onOpenChange={(open) => {
          if (!open) {
            setRejecting(null);
            setNote('');
          }
        }}
      >
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>{t('rejectTitle', { name: rejecting?.employeeName ?? '' })}</DialogTitle>
            <DialogDescription>{t('rejectHint')}</DialogDescription>
          </DialogHeader>
          <Field label={t('rejectNote')} htmlFor="fix-reject-note">
            <Textarea
              id="fix-reject-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={FIX_NOTE_MAX}
              showCount
            />
          </Field>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRejecting(null)}>
              {t('cancel')}
            </Button>
            <Button
              variant="destructive"
              disabled={note.trim() === ''}
              loading={decide.isPending}
              onClick={() => rejecting && void handle(rejecting, 'reject', note)}
            >
              {t('reject')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
