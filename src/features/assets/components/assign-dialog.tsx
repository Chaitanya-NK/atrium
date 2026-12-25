'use client';

import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocale, useTranslations } from 'next-intl';
import {
  Button,
  Combobox,
  DatePicker,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
  Textarea,
  toast,
} from '@kineticui/ui';
import { Form, FormField, FormSubmit } from '@kineticui/ui/form';
import { fromDateOnly, toDateOnly } from '@/shared/utils/date.utils';
import { ASSET_NOTE_MAX, HANDED_WITH_MAX } from '../constants/assets.constants';
import { useAssetOptions, useAssignAsset } from '../hooks/use-assets';
import { assignFormSchema, type AssignFormInput } from '../schemas/assets.schema';
import type { AssetRef } from './asset-ref';

const FIELD_RULES = {
  employee_not_active: 'employeeId',
  date_required: 'on',
  date_in_future: 'on',
  handed_with_too_long: 'handedWith',
  note_too_long: 'note',
} as const satisfies Record<string, keyof AssignFormInput>;

interface AssignDialogProps {
  /** null: closed. */
  asset: AssetRef | null;
  today: string;
  onClose: () => void;
}

/** Hand an asset from stock to someone. */
export function AssignDialog({ asset, today, onClose }: AssignDialogProps) {
  const t = useTranslations('assets.assign');
  const locale = useLocale();
  const assign = useAssignAsset();
  const options = useAssetOptions(asset !== null);
  const [failure, setFailure] = useState<string | null>(null);

  const schema = useMemo(
    () =>
      assignFormSchema({
        personRequired: t('errors.personRequired'),
        dateRequired: t('errors.date_required'),
        handedWithTooLong: t('errors.handed_with_too_long', { max: HANDED_WITH_MAX }),
        noteTooLong: t('errors.note_too_long', { max: ASSET_NOTE_MAX }),
      }),
    [t],
  );
  const form = useForm<AssignFormInput>({
    resolver: zodResolver(schema),
    defaultValues: {
      assetId: asset?.id ?? '',
      employeeId: '',
      on: today,
      handedWith: '',
      note: '',
    },
  });

  const people = (options.data?.people ?? []).map((p) => ({
    value: p.id,
    label: t('personOption', { name: p.name, title: p.title, count: p.assets }),
  }));

  async function onSubmit(values: AssignFormInput) {
    setFailure(null);
    const result = await assign.mutateAsync(values);
    if (!result.ok) {
      const message = t(`errors.${result.code}`);
      if (result.code in FIELD_RULES) {
        form.setError(FIELD_RULES[result.code as keyof typeof FIELD_RULES], { message });
      } else {
        setFailure(message);
      }
      return;
    }
    const name = options.data?.people.find((p) => p.id === values.employeeId)?.name ?? '';
    toast.success(t('done', { tag: asset?.tag ?? '', name }));
    onClose();
  }

  return (
    <Dialog open={asset !== null} onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>
            {t('title', { tag: asset?.tag ?? '', name: asset?.name ?? '' })}
          </DialogTitle>
          <DialogDescription>{t('subtitle')}</DialogDescription>
        </DialogHeader>
        {failure ? (
          <p
            role="alert"
            className="border-danger/40 bg-danger-soft text-danger rounded-xl border px-4 py-3 text-sm"
          >
            {failure}
          </p>
        ) : null}
        <Form form={form} onSubmit={onSubmit}>
          <FormField name="employeeId" label={t('person')} required>
            {(field) => (
              <Combobox
                aria-label={t('person')}
                options={people}
                value={field.value}
                onValueChange={(id) => field.onChange(id)}
                placeholder={t('personPlaceholder')}
                searchPlaceholder={t('searchPeople')}
                emptyText={t('noPeople')}
              />
            )}
          </FormField>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField name="on" label={t('on')} required>
              {(field) => (
                <DatePicker
                  id={field.id}
                  locale={locale}
                  placeholder={t('datePlaceholder')}
                  value={field.value ? fromDateOnly(field.value) : undefined}
                  onValueChange={(d) => field.onChange(d ? toDateOnly(d) : '')}
                />
              )}
            </FormField>
            <FormField name="handedWith" label={t('handedWith')}>
              {(field) => (
                <Input
                  {...field}
                  maxLength={HANDED_WITH_MAX}
                  placeholder={t('handedWithPlaceholder')}
                  autoComplete="off"
                />
              )}
            </FormField>
          </div>
          <FormField name="note" label={t('note')}>
            {(field) => <Textarea {...field} rows={2} maxLength={ASSET_NOTE_MAX} />}
          </FormField>
          <div className="flex justify-end gap-3">
            <Button variant="ghost" type="button" onClick={onClose}>
              {t('cancel')}
            </Button>
            <FormSubmit pendingLabel={t('saving')} successLabel={t('savedShort')}>
              {t('submit')}
            </FormSubmit>
          </div>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
