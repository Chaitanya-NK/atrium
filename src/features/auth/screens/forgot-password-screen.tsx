'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { Button, Input } from '@kineticui/ui';
import { Form, FormField, FormSubmit } from '@kineticui/ui/form';
import { ChevronLeftIcon, MailIcon } from '@kineticui/icons';
import { RESET_LINK_TTL_MINUTES } from '@/shared/constants/auth.constants';
import { ROUTES } from '@/shared/constants/routes';
import { AuthAlert, AuthHeader, AuthLayout } from '../components/auth-layout';
import { useRequestPasswordReset } from '../hooks/use-password-reset';
import {
  createForgotPasswordSchema,
  type ForgotPasswordInput,
} from '../schemas/password-reset.schema';

const bold = (chunks: React.ReactNode) => <b className="text-foreground font-medium">{chunks}</b>;

export function ForgotPasswordScreen() {
  const t = useTranslations('forgotPassword');
  const request = useRequestPasswordReset();

  const schema = useMemo(
    () =>
      createForgotPasswordSchema({
        emailRequired: t('errors.emailRequired'),
        emailInvalid: t('errors.emailInvalid'),
      }),
    [t],
  );
  const form = useForm<ForgotPasswordInput>({
    resolver: zodResolver(schema),
    defaultValues: { email: '' },
  });

  const sentTo = request.data?.ok ? request.variables?.email : null;
  const failure = request.data && !request.data.ok ? request.data.code : null;

  const backToSignIn = (
    <Link
      href={ROUTES.login}
      className="text-muted hover:text-foreground flex items-center gap-1 text-sm"
    >
      <ChevronLeftIcon size={15} /> {t('back')}
    </Link>
  );

  // Sent: the same answer whether or not the account exists.
  if (sentTo) {
    return (
      <AuthLayout>
        <span className="bg-accent-soft text-accent-soft-foreground flex size-12 items-center justify-center rounded-2xl">
          <MailIcon size={22} aria-hidden />
        </span>
        <AuthHeader
          title={t('sentTitle')}
          subtitle={t.rich('sentBody', {
            email: sentTo,
            minutes: RESET_LINK_TTL_MINUTES,
            b: bold,
          })}
        />
        <p className="text-subtle text-sm">{t('sentHint')}</p>
        <Button
          variant="outline"
          loading={request.isPending}
          onClick={() => request.mutate({ email: sentTo })}
        >
          {t('resend')}
        </Button>
        {backToSignIn}
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <AuthHeader title={t('title')} subtitle={t('subtitle')} />

      {failure ? <AuthAlert>{t(`errors.${failure}`)}</AuthAlert> : null}

      <Form
        form={form}
        onSubmit={async (values) => {
          await request.mutateAsync(values);
        }}
      >
        <FormField name="email" label={t('email')} required>
          {(field) => <Input {...field} type="email" autoComplete="email" autoFocus />}
        </FormField>
        <FormSubmit pendingLabel={t('submitting')} successLabel={t('submitted')}>
          {t('submit')}
        </FormSubmit>
      </Form>

      {backToSignIn}
    </AuthLayout>
  );
}
