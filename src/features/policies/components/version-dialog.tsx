'use client';

import { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocale, useTranslations } from 'next-intl';
import {
  Button,
  Checkbox,
  DatePicker,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Textarea,
  toast,
} from '@kineticui/ui';
import { Form, FormField, FormSubmit } from '@kineticui/ui/form';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { fromDateOnly, todayIn, toDateOnly } from '@/shared/utils/date.utils';
import { CHANGES_MAX, PDF_MAX_MB } from '../constants/policies.constants';
import { usePdfUpload } from '../hooks/use-pdf-upload';
import { usePublishVersion } from '../hooks/use-policies';
import {
  versionFormSchema,
  type AdminRow,
  type VersionFormInput,
} from '../schemas/policies.schema';
import { PdfPicker } from './pdf-picker';

/** Publish a policy's next version: the new PDF, what changed, and whether everyone confirms again. */
export function VersionDialog({ row, onClose }: { row: AdminRow | null; onClose: () => void }) {
  const t = useTranslations('policies.version');
  return (
    <Dialog open={row !== null} onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent size="md">
        {row ? (
          <>
            <DialogHeader>
              <DialogTitle>{t('title', { title: row.title })}</DialogTitle>
              <DialogDescription>{t('subtitle', { version: row.version + 1 })}</DialogDescription>
            </DialogHeader>
            <VersionForm row={row} onClose={onClose} />
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function VersionForm({ row, onClose }: { row: AdminRow; onClose: () => void }) {
  const t = useTranslations('policies.version');
  const locale = useLocale();
  const publish = usePublishVersion();
  const upload = usePdfUpload();
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const today = todayIn(APP_TIME_ZONE);
  const next = row.version + 1;

  const schema = useMemo(
    () =>
      versionFormSchema({
        titleRequired: '',
        titleTooLong: '',
        changesTooLong: t('errors.changes_too_long', { max: CHANGES_MAX }),
      }),
    [t],
  );
  const form = useForm<VersionFormInput>({
    resolver: zodResolver(schema),
    defaultValues: { changes: '', asksAgain: row.needsAck, confirmBy: '' },
  });
  const asksAgain = useWatch({ control: form.control, name: 'asksAgain' });

  function pick(picked: File) {
    const problem = upload.check(picked);
    setFileError(problem ? t(`errors.${problem}`, { max: PDF_MAX_MB }) : null);
    setFile(problem ? null : picked);
  }

  async function onSubmit(values: VersionFormInput) {
    if (!file) {
      setFileError(t('errors.file_required'));
      return;
    }
    setSending(true);
    const sent = await upload.send(file);
    if (typeof sent === 'string') {
      setSending(false);
      setFileError(t(`errors.${sent}`, { max: PDF_MAX_MB }));
      return;
    }
    const asks = row.needsAck && values.asksAgain;
    const result = await publish.mutateAsync({
      policyId: row.id,
      changes: values.changes,
      asksAgain: asks,
      confirmBy: asks ? values.confirmBy : '',
      uploadId: sent.uploadId,
      fileName: file.name,
      size: file.size,
    });
    setSending(false);
    if (!result.ok) {
      if (result.code === 'confirm_by_invalid') {
        form.setError('confirmBy', { message: t('errors.confirm_by_invalid') });
      } else if (result.code === 'changes_too_long') {
        form.setError('changes', { message: t('errors.changes_too_long', { max: CHANGES_MAX }) });
      } else {
        setFileError(t(`errors.${result.code}`, { max: PDF_MAX_MB }));
      }
      return;
    }
    toast.success(t('published', { title: row.title, version: result.data.version }));
    onClose();
  }

  return (
    <Form form={form} onSubmit={onSubmit}>
      <PdfPicker
        file={file}
        error={fileError}
        sending={sending}
        progress={upload.progress}
        onPick={pick}
      />
      <FormField name="changes" label={t('changes')} description={t('changesHint')}>
        {(field) => (
          <Textarea
            {...field}
            rows={3}
            maxLength={CHANGES_MAX}
            placeholder={t('changesPlaceholder')}
          />
        )}
      </FormField>
      {row.needsAck ? (
        <>
          <FormField name="asksAgain" label={t('asksAgainLabel')}>
            {(field) => (
              <label className="flex cursor-pointer items-start gap-2.5 text-sm">
                <Checkbox
                  checked={field.value}
                  onCheckedChange={(on) => field.onChange(on === true)}
                  className="mt-0.5"
                />
                <span className="flex flex-col">
                  <span>{t('asksAgain', { version: next })}</span>
                  <span className="text-subtle text-xs">{t('asksAgainHint')}</span>
                </span>
              </label>
            )}
          </FormField>
          {asksAgain ? (
            <FormField name="confirmBy" label={t('confirmBy')}>
              {(field) => (
                <DatePicker
                  id={field.id}
                  locale={locale}
                  placeholder={t('confirmByPlaceholder')}
                  value={field.value ? fromDateOnly(field.value) : undefined}
                  onValueChange={(date) => field.onChange(date ? toDateOnly(date) : '')}
                  disabled={(date) => toDateOnly(date) < today}
                  className="max-w-[240px]"
                />
              )}
            </FormField>
          ) : null}
        </>
      ) : null}
      <div className="flex justify-end gap-3">
        <Button variant="ghost" type="button" onClick={onClose}>
          {t('cancel')}
        </Button>
        <FormSubmit pendingLabel={t('publishing')} successLabel={t('done')}>
          {t('publish', { version: next })}
        </FormSubmit>
      </div>
    </Form>
  );
}
