'use client';

import { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocale, useTranslations } from 'next-intl';
import {
  Button,
  DatePicker,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
  Select,
  Switch,
  toast,
} from '@kineticui/ui';
import { Form, FormField, FormSubmit } from '@kineticui/ui/form';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { fromDateOnly, todayIn, toDateOnly } from '@/shared/utils/date.utils';
import {
  CREATE_RULES,
  PDF_MAX_MB,
  POLICY_CATEGORIES,
  POLICY_TITLE_MAX,
  UPDATE_RULES,
} from '../constants/policies.constants';
import { PolicyCategory } from '../enums/policies.enums';
import { usePdfUpload } from '../hooks/use-pdf-upload';
import { useCreatePolicy, useUpdatePolicy } from '../hooks/use-policies';
import { policyFormSchema, type AdminRow, type PolicyFormInput } from '../schemas/policies.schema';
import { PdfPicker } from './pdf-picker';

type CreateCode =
  | (typeof CREATE_RULES)[number]
  | (typeof UPDATE_RULES)[number]
  | 'unauthenticated'
  | 'forbidden'
  | 'invalid_input'
  | 'server_error'
  | 'too_many_pending';

/** null: closed. 'new': a new policy. A row: change its name, category and whether it asks. */
export type PolicyFormTarget = 'new' | AdminRow | null;

export function PolicyFormDialog({
  target,
  onClose,
}: {
  target: PolicyFormTarget;
  onClose: () => void;
}) {
  const t = useTranslations('policies.form');
  const editing = target !== null && target !== 'new';
  return (
    <Dialog open={target !== null} onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent size="md">
        {target ? (
          <>
            <DialogHeader>
              <DialogTitle>{editing ? t('editTitle') : t('newTitle')}</DialogTitle>
              <DialogDescription>
                {editing ? t('editSubtitle') : t('newSubtitle')}
              </DialogDescription>
            </DialogHeader>
            <PolicyForm row={editing ? target : null} onClose={onClose} />
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function PolicyForm({ row, onClose }: { row: AdminRow | null; onClose: () => void }) {
  const t = useTranslations('policies.form');
  const tc = useTranslations('policies.categories');
  const locale = useLocale();
  const create = useCreatePolicy();
  const update = useUpdatePolicy();
  const upload = usePdfUpload();
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const today = todayIn(APP_TIME_ZONE);

  const schema = useMemo(
    () =>
      policyFormSchema({
        titleRequired: t('errors.title_invalid', { max: POLICY_TITLE_MAX }),
        titleTooLong: t('errors.title_invalid', { max: POLICY_TITLE_MAX }),
        changesTooLong: '',
      }),
    [t],
  );
  const form = useForm<PolicyFormInput>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: row?.title ?? '',
      category: row?.category ?? PolicyCategory.People,
      needsAck: row?.needsAck ?? true,
      confirmBy: '',
    },
  });
  const needsAck = useWatch({ control: form.control, name: 'needsAck' });

  function pick(picked: File) {
    const problem = upload.check(picked);
    setFileError(problem ? t(`errors.${problem}`, { max: PDF_MAX_MB }) : null);
    setFile(problem ? null : picked);
  }

  function showError(code: CreateCode) {
    if (code === 'title_invalid' || code === 'title_taken') {
      form.setError('title', { message: t(`errors.${code}`, { max: POLICY_TITLE_MAX }) });
    } else if (code === 'confirm_by_invalid') {
      form.setError('confirmBy', { message: t('errors.confirm_by_invalid') });
    } else {
      setFileError(t(`errors.${code}`, { max: PDF_MAX_MB }));
    }
  }

  async function onSubmit(values: PolicyFormInput) {
    if (row) {
      const result = await update.mutateAsync({
        policyId: row.id,
        title: values.title,
        category: values.category,
        needsAck: values.needsAck,
      });
      if (!result.ok) return showError(result.code);
      toast.success(t('saved'));
      onClose();
      return;
    }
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
    const result = await create.mutateAsync({
      ...values,
      confirmBy: values.needsAck ? values.confirmBy : '',
      uploadId: sent.uploadId,
      fileName: file.name,
      size: file.size,
    });
    setSending(false);
    if (!result.ok) return showError(result.code);
    toast.success(t('published', { title: values.title.trim() }));
    onClose();
  }

  return (
    <Form form={form} onSubmit={onSubmit}>
      <FormField name="title" label={t('name')} required>
        {(field) => (
          <Input
            {...field}
            maxLength={POLICY_TITLE_MAX}
            placeholder={t('namePlaceholder')}
            autoComplete="off"
          />
        )}
      </FormField>
      <FormField name="category" label={t('category')} required>
        {(field) => (
          <Select
            aria-label={t('category')}
            value={field.value}
            onValueChange={field.onChange}
            options={POLICY_CATEGORIES.map((c) => ({ value: c, label: tc(c) }))}
          />
        )}
      </FormField>
      <FormField name="needsAck" label={t('needsAck')} description={t('needsAckHint')}>
        {(field) => (
          <Switch
            aria-label={t('needsAck')}
            checked={field.value}
            onCheckedChange={field.onChange}
          />
        )}
      </FormField>
      {row ? null : (
        <>
          {needsAck ? (
            <FormField name="confirmBy" label={t('confirmBy')} description={t('confirmByHint')}>
              {(field) => (
                <DatePicker
                  id={field.id}
                  locale={locale}
                  placeholder={t('confirmByPlaceholder')}
                  value={field.value ? fromDateOnly(field.value) : undefined}
                  onValueChange={(date) => field.onChange(date ? toDateOnly(date) : '')}
                  disabled={(date) => toDateOnly(date) < today}
                />
              )}
            </FormField>
          ) : null}
          <PdfPicker
            file={file}
            error={fileError}
            sending={sending}
            progress={upload.progress}
            onPick={pick}
          />
        </>
      )}
      <div className="flex justify-end gap-3">
        <Button variant="ghost" type="button" onClick={onClose}>
          {t('cancel')}
        </Button>
        <FormSubmit pendingLabel={row ? t('saving') : t('publishing')} successLabel={t('done')}>
          {row ? t('save') : t('publish')}
        </FormSubmit>
      </div>
    </Form>
  );
}
