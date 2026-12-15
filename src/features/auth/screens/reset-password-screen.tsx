'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { Input } from '@kineticui/ui';
import { Form, FormField, FormSubmit } from '@kineticui/ui/form';
import { AlertTriangleIcon, CheckCircleIcon, ChevronLeftIcon } from '@kineticui/icons';
import { PASSWORD_MIN_LENGTH, RESET_LINK_TTL_MINUTES } from '@/shared/constants/auth.constants';
import { ROUTES } from '@/shared/constants/routes';
import { AuthAlert, AuthHeader, AuthLayout } from '../components/auth-layout';
import { useResetPassword } from '../hooks/use-password-reset';
import {
  createResetPasswordSchema,
  type ResetPasswordInput,
} from '../schemas/password-reset.schema';

const bold = (chunks: React.ReactNode) => <b className="text-foreground font-medium">{chunks}</b>;

const BUTTON_LINK =
  'bg-accent text-accent-foreground flex h-11 items-center justify-center rounded-xl text-sm font-semibold transition-opacity hover:opacity-90';

interface ResetPasswordScreenProps {
  token: string;
  /** The account this link is for, or null when the link is unknown, used or expired. */
  email: string | null;
}

export function ResetPasswordScreen({ token, email }: ResetPasswordScreenProps) {
  const t = useTranslations('resetPassword');
  const reset = useResetPassword();
  // The link can also die while the page is open (used in another tab, or expired).
  const [linkDead, setLinkDead] = useState(email === null);

  const schema = useMemo(
    () =>
      createResetPasswordSchema({
        passwordTooShort: t('errors.passwordTooShort', { min: PASSWORD_MIN_LENGTH }),
        passwordTooLong: t('errors.passwordTooLong'),
        mismatch: t('errors.mismatch'),
      }),
    [t],
  );
  const form = useForm<ResetPasswordInput>({
    resolver: zodResolver(schema),
    defaultValues: { token, password: '', confirm: '' },
  });

  const backToSignIn = (
    <Link
      href={ROUTES.login}
      className="text-muted hover:text-foreground flex items-center gap-1 text-sm"
    >
      <ChevronLeftIcon size={15} /> {t('back')}
    </Link>
  );

  if (reset.data?.ok) {
    return (
      <AuthLayout>
        <span className="bg-success-soft text-success flex size-12 items-center justify-center rounded-2xl">
          <CheckCircleIcon size={22} aria-hidden />
        </span>
        <AuthHeader title={t('doneTitle')} subtitle={t('doneBody')} />
        <Link href={ROUTES.login} className={BUTTON_LINK}>
          {t('signIn')}
        </Link>
      </AuthLayout>
    );
  }

  if (linkDead || email === null) {
    return (
      <AuthLayout>
        <span className="bg-warning-soft text-warning flex size-12 items-center justify-center rounded-2xl">
          <AlertTriangleIcon size={22} aria-hidden />
        </span>
        <AuthHeader
          title={t('invalidTitle')}
          subtitle={t('invalidBody', { minutes: RESET_LINK_TTL_MINUTES })}
        />
        <Link href={ROUTES.forgotPassword} className={BUTTON_LINK}>
          {t('requestNew')}
        </Link>
        {backToSignIn}
      </AuthLayout>
    );
  }

  const failure = reset.data && !reset.data.ok ? reset.data.code : null;

  return (
    <AuthLayout>
      <AuthHeader title={t('title')} subtitle={t.rich('subtitle', { email, b: bold })} />

      {failure === 'invalid_input' ? <AuthAlert>{t('errors.invalid_input')}</AuthAlert> : null}

      <Form
        form={form}
        onSubmit={async (values) => {
          const result = await reset.mutateAsync(values);
          if (!result.ok && result.code === 'invalid_token') setLinkDead(true);
        }}
      >
        <FormField
          name="password"
          label={t('password')}
          description={t('passwordHint', { min: PASSWORD_MIN_LENGTH })}
          required
        >
          {(field) => <Input {...field} type="password" autoComplete="new-password" autoFocus />}
        </FormField>
        <FormField name="confirm" label={t('confirm')} required>
          {(field) => <Input {...field} type="password" autoComplete="new-password" />}
        </FormField>
        <FormSubmit pendingLabel={t('submitting')} successLabel={t('submitted')}>
          {t('submit')}
        </FormSubmit>
      </Form>

      {backToSignIn}
    </AuthLayout>
  );
}
