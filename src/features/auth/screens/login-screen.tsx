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
import { BrandPanel } from '../components/brand-panel';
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
    <main className="grid min-h-dvh lg:grid-cols-2">
      <BrandPanel />
      <section className="flex items-center justify-center p-8">
        <div className="flex w-full max-w-sm flex-col gap-6">
          <header className="flex flex-col gap-2">
            <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
            <p className="text-muted">{t('subtitle')}</p>
          </header>

          {failure ? (
            <p
              role="alert"
              className="border-danger/40 bg-danger-soft text-danger rounded-xl border px-4 py-3 text-sm"
            >
              {t(`errors.${failure}`, { minutes: LOCKOUT_MINUTES })}
            </p>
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
        </div>
      </section>
    </main>
  );
}
