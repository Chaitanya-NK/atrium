'use client';

import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useFormatter, useTranslations } from 'next-intl';
import { Checkbox, Input, toast } from '@kineticui/ui';
import { Form, FormField, FormSubmit } from '@kineticui/ui/form';
import { PASSWORD_MIN_LENGTH } from '@/shared/constants/auth.constants';
import { useChangePassword } from '../hooks/use-settings';
import { createChangePasswordSchema, type ChangePasswordInput } from '../schemas/settings.schema';

const EMPTY: ChangePasswordInput = { current: '', password: '', confirm: '', signOutOthers: true };

/** Change your password, or set one if you only ever used Google. */
export function PasswordCard({
  hasPassword,
  changedAt,
}: {
  hasPassword: boolean;
  changedAt: string | null;
}) {
  const t = useTranslations('settings.password');
  const format = useFormatter();
  const change = useChangePassword();
  const schema = useMemo(
    () =>
      createChangePasswordSchema(
        {
          currentRequired: t('errors.currentRequired'),
          passwordTooShort: t('errors.tooShort', { min: PASSWORD_MIN_LENGTH }),
          passwordTooLong: t('errors.tooLong'),
          mismatch: t('errors.mismatch'),
        },
        hasPassword,
      ),
    [t, hasPassword],
  );
  const form = useForm<ChangePasswordInput>({
    resolver: zodResolver(schema),
    defaultValues: EMPTY,
  });

  return (
    <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
      <div>
        <h2 className="font-display text-lg font-semibold">
          {hasPassword ? t('title') : t('setTitle')}
        </h2>
        <p className="text-muted text-sm">
          {!hasPassword
            ? t('none')
            : changedAt
              ? t('changed', { on: format.dateTime(new Date(changedAt), { dateStyle: 'medium' }) })
              : t('neverChanged')}
        </p>
      </div>
      <Form
        form={form}
        onSubmit={async (values) => {
          const result = await change.mutateAsync(values);
          if (!result.ok) {
            toast.error(t('errors.failed'));
            return;
          }
          const problem = result.data.problem;
          if (problem === 'wrong_password' || problem === 'locked' || problem === 'same_password') {
            form.setError(problem === 'same_password' ? 'password' : 'current', {
              message: t(`errors.${problem}`),
            });
            return;
          }
          form.reset(EMPTY);
          toast.success(values.signOutOthers ? t('doneSignedOut') : t('done'));
        }}
      >
        {hasPassword ? (
          <FormField name="current" label={t('current')} required>
            {(field) => <Input {...field} type="password" autoComplete="current-password" />}
          </FormField>
        ) : null}
        <FormField
          name="password"
          label={t('new')}
          description={t('hint', { min: PASSWORD_MIN_LENGTH })}
          required
        >
          {(field) => <Input {...field} type="password" autoComplete="new-password" />}
        </FormField>
        <FormField name="confirm" label={t('confirm')} required>
          {(field) => <Input {...field} type="password" autoComplete="new-password" />}
        </FormField>
        <FormField name="signOutOthers">
          {(field) => (
            <Checkbox
              id={field.id}
              checked={field.value}
              onCheckedChange={(v) => field.onChange(v === true)}
              label={t('signOutOthers')}
            />
          )}
        </FormField>
        <FormSubmit pendingLabel={t('saving')} successLabel={t('saved')}>
          {hasPassword ? t('submit') : t('setSubmit')}
        </FormSubmit>
      </Form>
    </section>
  );
}
