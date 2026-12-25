'use client';

import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { Button, Input, toast } from '@kineticui/ui';
import { Form, FormField, FormSubmit } from '@kineticui/ui/form';
import { LockIcon } from '@kineticui/icons';
import { BANK_NAME_MAX, HOLDER_MAX } from '../constants/onboarding.constants';
import { useSaveBank } from '../hooks/use-welcome';
import { bankFormSchema, type BankFormInput, type JoinerDetails } from '../schemas/welcome.schema';
import { FormFailure, WelcomeDialogFrame } from './welcome-dialog-frame';

const FIELD_RULES = {
  holder_invalid: 'holderName',
  account_invalid: 'accountNumber',
  ifsc_invalid: 'ifsc',
  bank_name_too_long: 'bankName',
} as const satisfies Record<string, keyof BankFormInput>;

interface BankDialogProps {
  onboardingId: string;
  details: JoinerDetails;
  open: boolean;
  onClose: () => void;
}

/** Where salary goes. The number is encrypted before it's stored; nobody reads it back here. */
export function BankDialog({ onboardingId, details, open, onClose }: BankDialogProps) {
  const t = useTranslations('onboarding.bank');
  return (
    <WelcomeDialogFrame
      open={open}
      onClose={onClose}
      title={t('title')}
      description={t('subtitle')}
    >
      <BankForm onboardingId={onboardingId} details={details} onClose={onClose} />
    </WelcomeDialogFrame>
  );
}

function BankForm({ onboardingId, details, onClose }: Omit<BankDialogProps, 'open'>) {
  const t = useTranslations('onboarding.bank');
  const save = useSaveBank();
  const [failure, setFailure] = useState<string | null>(null);

  const schema = useMemo(
    () =>
      bankFormSchema({
        holderRequired: t('errors.holder_invalid', { max: HOLDER_MAX }),
        holderTooLong: t('errors.holder_invalid', { max: HOLDER_MAX }),
        accountInvalid: t('errors.account_invalid'),
        accountMismatch: t('errors.account_mismatch'),
        ifscInvalid: t('errors.ifsc_invalid'),
        bankNameTooLong: t('errors.bank_name_too_long', { max: BANK_NAME_MAX }),
      }),
    [t],
  );
  const form = useForm<BankFormInput>({
    resolver: zodResolver(schema),
    defaultValues: {
      onboardingId,
      holderName: details.bankHolder ?? '',
      accountNumber: '',
      confirmAccount: '',
      ifsc: details.bankIfsc ?? '',
      bankName: details.bankName ?? '',
    },
  });

  async function onSubmit(values: BankFormInput) {
    setFailure(null);
    const result = await save.mutateAsync(values);
    if (!result.ok) {
      const message = t(`errors.${result.code}`, {
        max: result.code === 'holder_invalid' ? HOLDER_MAX : BANK_NAME_MAX,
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
      {details.bankLast4 ? (
        <p className="text-muted text-sm">{t('replacing', { last4: details.bankLast4 })}</p>
      ) : null}
      <Form form={form} onSubmit={onSubmit}>
        <FormField name="holderName" label={t('holder')} required>
          {(field) => <Input {...field} maxLength={HOLDER_MAX} autoComplete="name" />}
        </FormField>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField name="accountNumber" label={t('account')} required>
            {(field) => <Input {...field} inputMode="numeric" autoComplete="off" />}
          </FormField>
          <FormField name="confirmAccount" label={t('confirm')} required>
            {(field) => (
              <Input
                {...field}
                inputMode="numeric"
                autoComplete="off"
                onPaste={(e) => e.preventDefault()}
              />
            )}
          </FormField>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField name="ifsc" label={t('ifsc')} required>
            {(field) => (
              <Input
                {...field}
                maxLength={11}
                autoComplete="off"
                placeholder="HDFC0001234"
                className="uppercase"
              />
            )}
          </FormField>
          <FormField name="bankName" label={t('bankName')}>
            {(field) => <Input {...field} maxLength={BANK_NAME_MAX} autoComplete="off" />}
          </FormField>
        </div>
        <p className="text-subtle flex items-center gap-2 text-xs">
          <LockIcon size={13} aria-hidden /> {t('privacy')}
        </p>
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
