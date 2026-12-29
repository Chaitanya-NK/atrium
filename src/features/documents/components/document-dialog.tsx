'use client';

import { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  FileButton,
  Input,
  Progress,
  RadioCard,
  RadioGroup,
  Select,
  toast,
} from '@kineticui/ui';
import { Form, FormField, FormSubmit } from '@kineticui/ui/form';
import { UploadIcon } from '@kineticui/icons';
import {
  ADD_CATEGORIES,
  FILE_MAX_MB,
  FILE_TYPES,
  TITLE_MAX,
} from '../constants/documents.constants';
import { DocumentCategory } from '../enums/documents.enums';
import { useFileUpload } from '../hooks/use-file-upload';
import { useAddDocument, useRequiredTypes, useUpdateDocument } from '../hooks/use-documents';
import {
  documentFormSchema,
  type DocumentFormInput,
  type EmployeeDocument,
} from '../schemas/documents.schema';

const NONE = 'none';

export interface DocumentDialogTarget {
  employeeId: string;
  /** Whose file it goes in, when HR adds for someone else. */
  forName: string | null;
  /** null: a new document. */
  document: EmployeeDocument | null;
  /** For a new one: which required document it is meant to be. */
  requiredTypeId?: string;
  category?: DocumentCategory;
}

/** Add a document (pick what it is, then the file), or change one's name and kind. */
export function DocumentDialog({
  target,
  onClose,
}: {
  target: DocumentDialogTarget | null;
  onClose: () => void;
}) {
  const t = useTranslations('documents.dialog');
  return (
    <Dialog open={target !== null} onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent size="md">
        {target ? (
          <>
            <DialogHeader>
              <DialogTitle>
                {target.document
                  ? t('editTitle')
                  : target.forName
                    ? t('addForTitle', { name: target.forName.split(' ')[0] ?? target.forName })
                    : t('addTitle')}
              </DialogTitle>
              <DialogDescription>
                {target.document ? t('editSubtitle') : t('addSubtitle')}
              </DialogDescription>
            </DialogHeader>
            <DocumentForm target={target} onClose={onClose} />
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function DocumentForm({ target, onClose }: { target: DocumentDialogTarget; onClose: () => void }) {
  const t = useTranslations('documents.dialog');
  const tc = useTranslations('documents.categories');
  const types = useRequiredTypes();
  const add = useAddDocument();
  const update = useUpdateDocument();
  const upload = useFileUpload();
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const doc = target.document;

  const schema = useMemo(
    () =>
      documentFormSchema({
        titleRequired: t('errors.title_invalid', { max: TITLE_MAX }),
        titleTooLong: t('errors.title_invalid', { max: TITLE_MAX }),
      }),
    [t],
  );
  const presetType = (types.data?.types ?? []).find((x) => x.id === target.requiredTypeId);
  const form = useForm<DocumentFormInput>({
    resolver: zodResolver(schema),
    defaultValues: {
      category: doc?.category ?? target.category ?? presetType?.category ?? DocumentCategory.Id,
      title: doc?.title ?? presetType?.title ?? '',
      requiredTypeId: doc?.requiredTypeId ?? target.requiredTypeId ?? '',
    },
  });
  const category = useWatch({ control: form.control, name: 'category' });
  const typeOptions = (types.data?.types ?? []).filter((x) => x.category === category);

  function pick(files: File[]) {
    const picked = files[0] ?? null;
    if (!picked) return;
    const problem = upload.check(picked);
    setFileError(problem ? t(`errors.${problem}`, { max: FILE_MAX_MB }) : null);
    setFile(problem ? null : picked);
  }

  async function onSubmit(values: DocumentFormInput) {
    if (doc) {
      const result = await update.mutateAsync({ documentId: doc.id, ...values });
      if (!result.ok) {
        form.setError('title', { message: t(`errors.${result.code}`, { max: TITLE_MAX }) });
        return;
      }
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
      setFileError(t(`errors.${sent}`, { max: FILE_MAX_MB }));
      return;
    }
    const result = await add.mutateAsync({
      employeeId: target.employeeId,
      ...values,
      uploadId: sent.uploadId,
      fileName: file.name,
      size: file.size,
    });
    setSending(false);
    if (!result.ok) {
      setFileError(t(`errors.${result.code}`, { max: TITLE_MAX }));
      return;
    }
    toast.success(t('added', { title: values.title.trim() }));
    onClose();
  }

  return (
    <Form form={form} onSubmit={onSubmit}>
      <FormField name="category" label={t('category')} required>
        {(field) => (
          <RadioGroup
            aria-label={t('category')}
            value={field.value}
            onValueChange={(v) => {
              field.onChange(v);
              const kept = (types.data?.types ?? []).find(
                (x) => x.id === form.getValues('requiredTypeId'),
              );
              if (kept && kept.category !== v) form.setValue('requiredTypeId', '');
            }}
            className="grid gap-2 sm:grid-cols-2"
          >
            {ADD_CATEGORIES.map((c) => (
              <RadioCard key={c} value={c} title={tc(`${c}.title`)} description={tc(`${c}.hint`)} />
            ))}
          </RadioGroup>
        )}
      </FormField>
      {typeOptions.length > 0 ? (
        <FormField name="requiredTypeId" label={t('which')}>
          {(field) => (
            <Select
              aria-label={t('which')}
              value={field.value || NONE}
              onValueChange={(v) => {
                const id = v === NONE ? '' : v;
                field.onChange(id);
                const type = typeOptions.find((x) => x.id === id);
                if (type && !form.getValues('title').trim()) form.setValue('title', type.title);
              }}
              options={[
                { value: NONE, label: t('noneOfThese') },
                ...typeOptions.map((x) => ({ value: x.id, label: x.title })),
              ]}
            />
          )}
        </FormField>
      ) : null}
      <FormField name="title" label={t('name')} required>
        {(field) => (
          <Input
            {...field}
            maxLength={TITLE_MAX}
            placeholder={t('namePlaceholder')}
            autoComplete="off"
          />
        )}
      </FormField>
      {doc ? null : (
        <div className="flex flex-col gap-2">
          <div className="border-border flex items-center gap-3 rounded-xl border border-dashed p-4">
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm">{file ? file.name : t('noFile')}</span>
              <span className="text-subtle text-xs">{t('fileRules', { max: FILE_MAX_MB })}</span>
            </span>
            <FileButton accept={FILE_TYPES.join(',')} onFiles={pick} disabled={sending}>
              {({ open }) => (
                <Button type="button" size="sm" variant="outline" onClick={open} disabled={sending}>
                  <UploadIcon size={14} aria-hidden /> {file ? t('otherFile') : t('chooseFile')}
                </Button>
              )}
            </FileButton>
          </div>
          {sending ? (
            <Progress size="sm" value={upload.progress} aria-label={t('sending')} />
          ) : null}
          {fileError ? (
            <p role="alert" className="text-danger text-sm">
              {fileError}
            </p>
          ) : null}
        </div>
      )}
      <div className="flex justify-end gap-3">
        <Button variant="ghost" type="button" onClick={onClose}>
          {t('cancel')}
        </Button>
        <FormSubmit pendingLabel={doc ? t('saving') : t('uploading')} successLabel={t('done')}>
          {doc ? t('save') : t('upload')}
        </FormSubmit>
      </div>
    </Form>
  );
}
