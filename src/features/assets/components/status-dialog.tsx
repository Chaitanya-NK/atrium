'use client';

import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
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
  Textarea,
  toast,
} from '@kineticui/ui';
import { Form, FormField, FormSubmit } from '@kineticui/ui/form';
import { fromDateOnly, toDateOnly } from '@/shared/utils/date.utils';
import { firstName } from '@/shared/utils/string.utils';
import { ASSET_NOTE_MAX } from '../constants/assets.constants';
import type { AssetStatusAction } from '../enums/assets.enums';
import { useChangeAssetStatus } from '../hooks/use-assets';
import { statusFormSchema, type StatusFormInput } from '../schemas/assets.schema';
import type { AssetRef } from './asset-ref';

const FIELD_RULES = {
  date_required: 'on',
  date_in_future: 'on',
  date_before_assigned: 'on',
  note_too_long: 'note',
} as const satisfies Record<string, keyof StatusFormInput>;

interface StatusDialogProps {
  asset: AssetRef;
  /** null: closed. */
  action: AssetStatusAction | null;
  today: string;
  onClose: () => void;
}

/** Send to repair, back from repair, retire, or found: a date and a note. */
export function StatusDialog({ asset, action, today, onClose }: StatusDialogProps) {
  const t = useTranslations('assets.statusChange');
  const locale = useLocale();
  const change = useChangeAssetStatus();
  const [failure, setFailure] = useState<string | null>(null);
  const holder = asset.holderName ? firstName(asset.holderName) : 'none';

  const schema = useMemo(
    () =>
      statusFormSchema({
        dateRequired: t('errors.date_required'),
        noteTooLong: t('errors.note_too_long', { max: ASSET_NOTE_MAX }),
      }),
    [t],
  );
  const form = useForm<StatusFormInput>({
    resolver: zodResolver(schema),
    defaultValues: { assetId: asset.id, action: action ?? undefined, on: today, note: '' },
  });

  async function onSubmit(values: StatusFormInput) {
    setFailure(null);
    const result = await change.mutateAsync(values);
    if (!result.ok) {
      const message = t(`errors.${result.code}`);
      if (result.code in FIELD_RULES) {
        form.setError(FIELD_RULES[result.code as keyof typeof FIELD_RULES], { message });
      } else {
        setFailure(message);
      }
      return;
    }
    toast.success(t(`done.${result.data.status}`, { tag: asset.tag, name: holder }));
    onClose();
  }

  if (!action) return null;
  return (
    <Dialog open onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>{t(`${action}.title`, { tag: asset.tag })}</DialogTitle>
          <DialogDescription>{t(`${action}.subtitle`, { name: holder })}</DialogDescription>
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
          <FormField name="note" label={t('note')}>
            {(field) => (
              <Textarea
                {...field}
                rows={2}
                maxLength={ASSET_NOTE_MAX}
                placeholder={t(`${action}.notePlaceholder`)}
              />
            )}
          </FormField>
          <div className="flex justify-end gap-3">
            <Button variant="ghost" type="button" onClick={onClose}>
              {t('cancel')}
            </Button>
            <FormSubmit pendingLabel={t('saving')} successLabel={t('savedShort')}>
              {t(`${action}.submit`)}
            </FormSubmit>
          </div>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
