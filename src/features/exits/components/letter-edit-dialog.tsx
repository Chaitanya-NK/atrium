'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  toast,
} from '@kineticui/ui';
import { unknownFields } from '@/shared/utils/letters';
import { LETTER_FIELDS } from '../constants/exits.constants';
import { useSaveLetter } from '../hooks/use-exits';
import type { Letter } from '../schemas/exits.schema';
import { WordingEditor, type Wording } from './wording-editor';

/** HR changes one person's letter wording, or puts it back to the template. */
export function LetterEditDialog({
  employeeId,
  firstName,
  letter,
  onClose,
}: {
  employeeId: string;
  firstName: string;
  letter: Letter | null;
  onClose: () => void;
}) {
  const t = useTranslations('exits.edit');
  const tk = useTranslations('exits.kinds');
  return (
    <Dialog open={letter !== null} onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent size="lg">
        {letter ? (
          <>
            <DialogHeader>
              <DialogTitle>{t('title', { kind: tk(letter.kind), name: firstName })}</DialogTitle>
              <DialogDescription>{t('subtitle', { name: firstName })}</DialogDescription>
            </DialogHeader>
            <EditForm employeeId={employeeId} letter={letter} onClose={onClose} />
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function EditForm({
  employeeId,
  letter,
  onClose,
}: {
  employeeId: string;
  letter: Letter;
  onClose: () => void;
}) {
  const t = useTranslations('exits.edit');
  const save = useSaveLetter();
  const [wording, setWording] = useState<Wording>({ heading: letter.heading, body: letter.body });
  const [error, setError] = useState<string | null>(null);
  const bad =
    !wording.heading.trim() ||
    !wording.body.trim() ||
    unknownFields(`${wording.heading} ${wording.body}`, LETTER_FIELDS).length > 0;

  async function submit(reset: boolean) {
    setError(null);
    const result = await save.mutateAsync({
      employeeId,
      kind: letter.kind,
      heading: reset ? null : wording.heading,
      body: reset ? null : wording.body,
      signatoryId: letter.signatory?.id ?? null,
    });
    if (!result.ok) {
      setError(t(`errors.${result.code}`));
      return;
    }
    toast.success(reset ? t('resetDone') : t('saved'));
    onClose();
  }

  return (
    <div className="flex flex-col gap-4">
      <WordingEditor value={wording} onChange={setWording} idPrefix={`edit-${letter.kind}`} />
      {letter.approvedAt ? <p className="text-warning text-sm">{t('unapproves')}</p> : null}
      {error ? (
        <p role="alert" className="text-danger text-sm">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap justify-end gap-3">
        {letter.custom ? (
          <Button variant="ghost" onClick={() => submit(true)} disabled={save.isPending}>
            {t('reset')}
          </Button>
        ) : null}
        <Button variant="ghost" onClick={onClose}>
          {t('cancel')}
        </Button>
        <Button onClick={() => submit(false)} disabled={bad || save.isPending}>
          {save.isPending ? t('saving') : t('save')}
        </Button>
      </div>
    </div>
  );
}
