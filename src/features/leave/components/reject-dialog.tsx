'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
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
} from '@kineticui/ui';
import { LEAVE_NOTE_MAX } from '../constants/leave.constants';

interface RejectDialogProps {
  employeeName: string | null;
  busy: boolean;
  onCancel: () => void;
  onConfirm: (note: string) => void;
}

export function RejectDialog({ employeeName, busy, onCancel, onConfirm }: RejectDialogProps) {
  const t = useTranslations('leave.approvals');
  const [note, setNote] = useState('');
  const open = employeeName !== null;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setNote('');
          onCancel();
        }
      }}
    >
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>{t('rejectTitle', { name: employeeName ?? '' })}</DialogTitle>
          <DialogDescription>{t('rejectHint', { name: employeeName ?? '' })}</DialogDescription>
        </DialogHeader>
        <Field label={t('rejectNote')} htmlFor="reject-note">
          <Textarea
            id="reject-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={LEAVE_NOTE_MAX}
            showCount
          />
        </Field>
        <DialogFooter>
          <Button variant="ghost" onClick={onCancel}>
            {t('cancel')}
          </Button>
          <Button
            variant="destructive"
            loading={busy}
            disabled={note.trim().length === 0}
            onClick={() => onConfirm(note.trim())}
          >
            {t('rejectConfirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
