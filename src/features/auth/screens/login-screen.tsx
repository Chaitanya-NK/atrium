'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { Button, Input } from '@kineticui/ui';
import { Form, FormField, FormSubmit } from '@kineticui/ui/form';
import { LOCKOUT_MINUTES } from '@/shared/constants/auth.constants';
import { ROUTES } from '@/shared/constants/routes';
import { AuthAlert, AuthHeader, AuthLayout } from '../components/auth-layout';
import { useLogin } from '../hooks/use-login';
import { createLoginSchema, type LoginInput } from '../schemas/login.schema';

export function LoginScreen() {
  const t = useTranslations('login');
  const login = useLogin();

  const schema = useMemo(
    () =>
      createLoginSchema({
        emailRequired: t('errors.emailRequired'),
        emailInvalid: t('errors.emailInvalid'),
        passwordRequired: t('errors.passwordRequired'),
      }),
    [t],
  );

  const form = useForm<LoginInput>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  });

  const failure = login.data && !login.data.ok ? login.data.code : null;

  return (
    <AuthLayout>
      <AuthHeader title={t('title')} subtitle={t('subtitle')} />

      {failure ? (
        <AuthAlert>{t(`errors.${failure}`, { minutes: LOCKOUT_MINUTES })}</AuthAlert>
      ) : null}

      <Form
        form={form}
        onSubmit={async (values) => {
          await login.mutateAsync(values);
        }}
      >
        <FormField name="email" label={t('email')} required>
          {(field) => <Input {...field} type="email" autoComplete="email" />}
        </FormField>
        <FormField name="password" label={t('password')} required>
          {(field) => <Input {...field} type="password" autoComplete="current-password" />}
        </FormField>
        <FormSubmit pendingLabel={t('submitting')} successLabel={t('submitted')}>
          {t('submit')}
        </FormSubmit>
      </Form>

      <Button variant="outline" disabled>
        {t('google')}
      </Button>

      <Link href={ROUTES.forgotPassword} className="text-muted hover:text-foreground text-sm">
        {t('forgot')}
      </Link>
    </AuthLayout>
  );
}
