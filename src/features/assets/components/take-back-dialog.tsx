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
  RadioCard,
  RadioGroup,
  Textarea,
  toast,
} from '@kineticui/ui';
import { Form, FormField, FormSubmit } from '@kineticui/ui/form';
import { fromDateOnly, toDateOnly } from '@/shared/utils/date.utils';
import { firstName } from '@/shared/utils/string.utils';
import { ASSET_NOTE_MAX } from '../constants/assets.constants';
import { AssetCondition } from '../enums/assets.enums';
import { useTakeBackAsset } from '../hooks/use-assets';
import { takeBackFormSchema, type TakeBackFormInput } from '../schemas/assets.schema';
import type { AssetRef } from './asset-ref';

const FIELD_RULES = {
  condition_required: 'condition',
  date_required: 'on',
  date_in_future: 'on',
  date_before_assigned: 'on',
  note_too_long: 'note',
} as const satisfies Record<string, keyof TakeBackFormInput>;

interface TakeBackDialogProps {
  /** null: closed. */
  asset: AssetRef | null;
  today: string;
  /** What the condition starts at: Not returned, from the leaving checklist. */
  initialCondition?: AssetCondition;
  onClose: () => void;
}

/** Take an asset back. How it came back decides where it goes next. */
export function TakeBackDialog({
  asset,
  today,
  initialCondition = AssetCondition.Good,
  onClose,
}: TakeBackDialogProps) {
  const t = useTranslations('assets.takeBack');
  const locale = useLocale();
  const takeBack = useTakeBackAsset();
  const [failure, setFailure] = useState<string | null>(null);
  const name = asset?.holderName ?? '';

  const schema = useMemo(
    () =>
      takeBackFormSchema({
        dateRequired: t('errors.date_required'),
        noteTooLong: t('errors.note_too_long', { max: ASSET_NOTE_MAX }),
      }),
    [t],
  );
  const form = useForm<TakeBackFormInput>({
    resolver: zodResolver(schema),
    defaultValues: {
      assetId: asset?.id ?? '',
      condition: initialCondition,
      on: today,
      note: '',
    },
  });

  async function onSubmit(values: TakeBackFormInput) {
    setFailure(null);
    const result = await takeBack.mutateAsync(values);
    if (!result.ok) {
      const message = t(`errors.${result.code}`);
      if (result.code in FIELD_RULES) {
        form.setError(FIELD_RULES[result.code as keyof typeof FIELD_RULES], { message });
      } else {
        setFailure(message);
      }
      return;
    }
    toast.success(
      t(`done.${result.data.status}`, { tag: asset?.tag ?? '', name: firstName(name) }),
    );
    onClose();
  }

  return (
    <Dialog open={asset !== null} onOpenChange={(open) => (open ? null : onClose())}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>{t('title', { tag: asset?.tag ?? '', name })}</DialogTitle>
          <DialogDescription>{t('subtitle', { item: asset?.name ?? '' })}</DialogDescription>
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
          <FormField name="condition" label={t('condition')} required>
            {(field) => (
              <RadioGroup
                aria-label={t('condition')}
                value={field.value}
                onValueChange={field.onChange}
                className="grid gap-2 sm:grid-cols-2"
              >
                {Object.values(AssetCondition).map((c) => (
                  <RadioCard
                    key={c}
                    value={c}
                    title={t(`conditions.${c}`)}
                    description={t(`next.${c}`)}
                  />
                ))}
              </RadioGroup>
            )}
          </FormField>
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
                placeholder={t('notePlaceholder')}
              />
            )}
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
