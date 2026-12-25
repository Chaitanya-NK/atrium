'use client';

import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocale, useTranslations } from 'next-intl';
import { Button, DatePicker, Input, Textarea, toast } from '@kineticui/ui';
import { Form, FormField, FormSubmit } from '@kineticui/ui/form';
import { fromDateOnly, toDateOnly } from '@/shared/utils/date.utils';
import {
  ADDRESS_MAX,
  EMERGENCY_NAME_MAX,
  EMERGENCY_RELATION_MAX,
} from '../constants/onboarding.constants';
import { useSavePersonal } from '../hooks/use-welcome';
import type { JoinerDetails } from '../schemas/welcome.schema';
import { personalFormSchema, type PersonalFormInput } from '../schemas/welcome.schema';
import { FormFailure, WelcomeDialogFrame } from './welcome-dialog-frame';

const FIELD_RULES = {
  address_invalid: 'address',
  birth_date_invalid: 'birthDate',
  phone_invalid: 'phone',
  emergency_name_invalid: 'emergencyName',
  emergency_relation_invalid: 'emergencyRelation',
  emergency_phone_invalid: 'emergencyPhone',
} as const satisfies Record<string, keyof PersonalFormInput>;

interface PersonalDialogProps {
  onboardingId: string;
  details: JoinerDetails;
  open: boolean;
  onClose: () => void;
}

/** Address, birth date, phone and who to call in an emergency. */
export function PersonalDialog({ onboardingId, details, open, onClose }: PersonalDialogProps) {
  const t = useTranslations('onboarding.personal');
  return (
    <WelcomeDialogFrame
      open={open}
      onClose={onClose}
      title={t('title')}
      description={t('subtitle')}
    >
      <PersonalForm onboardingId={onboardingId} details={details} onClose={onClose} />
    </WelcomeDialogFrame>
  );
}

function PersonalForm({ onboardingId, details, onClose }: Omit<PersonalDialogProps, 'open'>) {
  const t = useTranslations('onboarding.personal');
  const locale = useLocale();
  const save = useSavePersonal();
  const [failure, setFailure] = useState<string | null>(null);

  const schema = useMemo(
    () =>
      personalFormSchema({
        addressRequired: t('errors.address_invalid', { max: ADDRESS_MAX }),
        addressTooLong: t('errors.address_invalid', { max: ADDRESS_MAX }),
        birthDateRequired: t('errors.birth_date_invalid'),
        phoneInvalid: t('errors.phone_invalid'),
        emergencyNameRequired: t('errors.emergency_name_invalid', { max: EMERGENCY_NAME_MAX }),
        emergencyNameTooLong: t('errors.emergency_name_invalid', { max: EMERGENCY_NAME_MAX }),
        emergencyRelationRequired: t('errors.emergency_relation_invalid', {
          max: EMERGENCY_RELATION_MAX,
        }),
        emergencyRelationTooLong: t('errors.emergency_relation_invalid', {
          max: EMERGENCY_RELATION_MAX,
        }),
        emergencyPhoneInvalid: t('errors.emergency_phone_invalid'),
      }),
    [t],
  );
  const form = useForm<PersonalFormInput>({
    resolver: zodResolver(schema),
    defaultValues: {
      onboardingId,
      address: details.address ?? '',
      birthDate: details.birthDate ?? '',
      phone: details.phone ?? '',
      emergencyName: details.emergencyName ?? '',
      emergencyRelation: details.emergencyRelation ?? '',
      emergencyPhone: details.emergencyPhone ?? '',
    },
  });

  async function onSubmit(values: PersonalFormInput) {
    setFailure(null);
    const result = await save.mutateAsync(values);
    if (!result.ok) {
      const message = t(`errors.${result.code}`, {
        max: result.code === 'address_invalid' ? ADDRESS_MAX : EMERGENCY_NAME_MAX,
      });
      if (result.code in FIELD_RULES) {
        form.setError(FIELD_RULES[result.code as keyof typeof FIELD_RULES], { message });
      } else {
        setFailure(message);
      }
      return;
    }
    toast.success(t('saved'));
    onClose();
  }

  return (
    <>
      <FormFailure message={failure} />
      <Form form={form} onSubmit={onSubmit}>
        <FormField name="address" label={t('address')} required>
          {(field) => (
            <Textarea {...field} rows={3} maxLength={ADDRESS_MAX} placeholder={t('addressHint')} />
          )}
        </FormField>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField name="birthDate" label={t('birthDate')} required>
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
          <FormField name="phone" label={t('phone')} required>
            {(field) => (
              <Input {...field} inputMode="tel" autoComplete="tel" placeholder="+91 98765 43210" />
            )}
          </FormField>
        </div>
        <fieldset className="border-border flex flex-col gap-3 rounded-xl border p-4">
          <legend className="px-1 text-sm font-medium">{t('emergency')}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField name="emergencyName" label={t('emergencyName')} required>
              {(field) => <Input {...field} maxLength={EMERGENCY_NAME_MAX} autoComplete="off" />}
            </FormField>
            <FormField name="emergencyRelation" label={t('emergencyRelation')} required>
              {(field) => (
                <Input
                  {...field}
                  maxLength={EMERGENCY_RELATION_MAX}
                  placeholder={t('relationHint')}
                  autoComplete="off"
                />
              )}
            </FormField>
          </div>
          <FormField name="emergencyPhone" label={t('emergencyPhone')} required>
            {(field) => <Input {...field} inputMode="tel" autoComplete="off" />}
          </FormField>
        </fieldset>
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
