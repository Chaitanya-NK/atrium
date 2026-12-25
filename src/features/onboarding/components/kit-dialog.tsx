'use client';

import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { Button, Checkbox, Input, RadioCard, RadioGroup, Select, toast } from '@kineticui/ui';
import { Form, FormField, FormSubmit } from '@kineticui/ui/form';
import {
  KEYBOARDS,
  KIT_EXTRAS,
  KIT_NOTE_MAX,
  TSHIRT_SIZES,
} from '../constants/onboarding.constants';
import { useSaveKit } from '../hooks/use-welcome';
import {
  kitFormSchema,
  type Kit,
  type KitFormInput,
  type KitLaptop,
} from '../schemas/welcome.schema';
import { FormFailure, WelcomeDialogFrame } from './welcome-dialog-frame';

interface KitDialogProps {
  onboardingId: string;
  kit: Kit | null;
  laptops: readonly KitLaptop[];
  open: boolean;
  onClose: () => void;
}

/** Laptop, T-shirt, keyboard and desk extras, ready on day 1. */
export function KitDialog({ onboardingId, kit, laptops, open, onClose }: KitDialogProps) {
  const t = useTranslations('onboarding.kit');
  return (
    <WelcomeDialogFrame
      open={open}
      onClose={onClose}
      title={t('title')}
      description={t('subtitle')}
      size="lg"
    >
      <KitForm onboardingId={onboardingId} kit={kit} laptops={laptops} onClose={onClose} />
    </WelcomeDialogFrame>
  );
}

function KitForm({ onboardingId, kit, laptops, onClose }: Omit<KitDialogProps, 'open'>) {
  const t = useTranslations('onboarding.kit');
  const save = useSaveKit();
  const [failure, setFailure] = useState<string | null>(null);

  const schema = useMemo(
    () =>
      kitFormSchema({
        laptopRequired: t('errors.laptop_invalid'),
        noteTooLong: t('errors.note_too_long', { max: KIT_NOTE_MAX }),
      }),
    [t],
  );
  const form = useForm<KitFormInput>({
    resolver: zodResolver(schema),
    defaultValues: {
      onboardingId,
      laptop: kit?.laptop ?? laptops[0]?.key ?? '',
      tshirt: kit?.tshirt ?? 'm',
      keyboard: kit?.keyboard ?? 'us',
      extras: kit?.extras ?? [],
      note: kit?.note ?? '',
    },
  });

  async function onSubmit(values: KitFormInput) {
    setFailure(null);
    const result = await save.mutateAsync(values);
    if (!result.ok) {
      setFailure(t(`errors.${result.code}`, { max: KIT_NOTE_MAX }));
      return;
    }
    toast.success(t('saved'));
    onClose();
  }

  return (
    <>
      <FormFailure message={failure} />
      <Form form={form} onSubmit={onSubmit}>
        <FormField name="laptop" label={t('laptop')} required>
          {(field) => (
            <RadioGroup
              aria-label={t('laptop')}
              value={field.value}
              onValueChange={field.onChange}
              className="grid gap-2 sm:grid-cols-3"
            >
              {laptops.map((l) => (
                <RadioCard
                  key={l.key}
                  value={l.key}
                  title={l.name}
                  description={l.specs ?? undefined}
                />
              ))}
            </RadioGroup>
          )}
        </FormField>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField name="tshirt" label={t('tshirt')} required>
            {(field) => (
              <Select
                aria-label={t('tshirt')}
                value={field.value}
                onValueChange={field.onChange}
                options={TSHIRT_SIZES.map((s) => ({ value: s, label: s.toUpperCase() }))}
              />
            )}
          </FormField>
          <FormField name="keyboard" label={t('keyboard')} required>
            {(field) => (
              <Select
                aria-label={t('keyboard')}
                value={field.value}
                onValueChange={field.onChange}
                options={KEYBOARDS.map((k) => ({ value: k, label: t(`keyboards.${k}`) }))}
              />
            )}
          </FormField>
        </div>
        <FormField name="extras" label={t('extras')}>
          {(field) => (
            <div className="grid gap-2 sm:grid-cols-3">
              {KIT_EXTRAS.map((x) => (
                <Checkbox
                  key={`extra-${x}`}
                  checked={field.value.includes(x)}
                  onCheckedChange={(on) =>
                    field.onChange(
                      on === true
                        ? [...field.value, x]
                        : field.value.filter((v: string) => v !== x),
                    )
                  }
                  label={t(`extraNames.${x}`)}
                />
              ))}
            </div>
          )}
        </FormField>
        <FormField name="note" label={t('note')}>
          {(field) => (
            <Input
              {...field}
              maxLength={KIT_NOTE_MAX}
              placeholder={t('notePlaceholder')}
              autoComplete="off"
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
    </>
  );
}
