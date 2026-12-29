'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useFormatter, useTranslations } from 'next-intl';
import { Button, Input } from '@kineticui/ui';
import { Form, FormField, FormSubmit } from '@kineticui/ui/form';
import { AlertTriangleIcon } from '@kineticui/icons';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { INVITE_TTL_DAYS, PASSWORD_MIN_LENGTH } from '@/shared/constants/auth.constants';
import { ROUTES } from '@/shared/constants/routes';
import { GoogleInviteFailure } from '@/shared/enums/google-invite-failure.enum';
import { firstName } from '@/shared/utils/string.utils';
import { AuthAlert, AuthHeader, AuthLayout } from '../components/auth-layout';
import { GoogleLogo } from '@/shared/icons/brands';
import { InvitePanel } from '../components/invite-panel';
import { useAcceptInvite } from '../hooks/use-accept-invite';
import {
  createAcceptInviteSchema,
  type AcceptInviteInput,
  type InviteSummary,
} from '../schemas/accept-invite.schema';

/** ?error=… from the Google callback. Anything unexpected in the URL is simply ignored. */
const GoogleErrorParamSchema = z.enum(GoogleInviteFailure).nullable().catch(null);

const bold = (chunks: React.ReactNode) => <b className="text-foreground font-medium">{chunks}</b>;

const BUTTON_LINK =
  'bg-accent text-accent-foreground flex h-11 items-center justify-center rounded-xl text-sm font-semibold transition-opacity hover:opacity-90';

interface AcceptInviteScreenProps {
  token: string;
  /** What the invite is for, or null when the link is unknown, used or expired. */
  invite: InviteSummary | null;
}

export function AcceptInviteScreen({ token, invite }: AcceptInviteScreenProps) {
  const t = useTranslations('acceptInvite');
  const format = useFormatter();
  const router = useRouter();
  const googleError = GoogleErrorParamSchema.parse(useSearchParams().get('error'));
  const accept = useAcceptInvite();
  // The link can also die while the page is open (used in another tab, or expired).
  const [linkDead, setLinkDead] = useState(invite === null);

  const schema = useMemo(
    () =>
      createAcceptInviteSchema({
        passwordTooShort: t('errors.passwordTooShort', { min: PASSWORD_MIN_LENGTH }),
        passwordTooLong: t('errors.passwordTooLong'),
        mismatch: t('errors.mismatch'),
      }),
    [t],
  );
  const form = useForm<AcceptInviteInput>({
    resolver: zodResolver(schema),
    defaultValues: { token, password: '', confirm: '' },
  });

  if (linkDead || invite === null) {
    return (
      <AuthLayout>
        <span className="bg-warning-soft text-warning flex size-12 items-center justify-center rounded-2xl">
          <AlertTriangleIcon size={22} aria-hidden />
        </span>
        <AuthHeader
          title={t('invalidTitle')}
          subtitle={t('invalidBody', { days: INVITE_TTL_DAYS })}
        />
        <Link href={ROUTES.login} className={BUTTON_LINK}>
          {t('signIn')}
        </Link>
      </AuthLayout>
    );
  }

  // A failed password attempt replaces an older Google message.
  const failure = accept.data && !accept.data.ok ? accept.data.code : googleError;
  const googleHref = `${ROUTES.googleSignIn}?${new URLSearchParams({ invite: token })}`;

  return (
    <AuthLayout panel={<InvitePanel invite={invite} />}>
      <AuthHeader
        title={t('greeting', { name: firstName(invite.name) })}
        subtitle={
          invite.inviterName
            ? t.rich('invitedBy', { inviter: invite.inviterName, email: invite.email, b: bold })
            : t.rich('invitedByHr', { email: invite.email, b: bold })
        }
      />

      {failure ? <AuthAlert>{t(`errors.${failure}`, { email: invite.email })}</AuthAlert> : null}

      {/* A plain link: the route handler redirects to Google, so no client navigation. */}
      <Button variant="outline" asChild>
        <a href={googleHref}>
          <GoogleLogo size={16} /> {t('google')}
        </a>
      </Button>

      <div className="text-subtle flex items-center gap-3 text-xs">
        <span className="bg-border h-px flex-1" />
        {t('or')}
        <span className="bg-border h-px flex-1" />
      </div>

      <Form
        form={form}
        onSubmit={async (values) => {
          const result = await accept.mutateAsync(values);
          if (result.ok) router.replace(ROUTES.dashboard);
          else if (result.code === 'invalid_token') setLinkDead(true);
        }}
      >
        <FormField
          name="password"
          label={t('password')}
          description={t('passwordHint', { min: PASSWORD_MIN_LENGTH })}
          required
        >
          {(field) => <Input {...field} type="password" autoComplete="new-password" />}
        </FormField>
        <FormField name="confirm" label={t('confirm')} required>
          {(field) => <Input {...field} type="password" autoComplete="new-password" />}
        </FormField>
        {/* So password managers save the new password under the right account. */}
        <input
          type="email"
          name="username"
          value={invite.email}
          autoComplete="username"
          readOnly
          hidden
        />
        <FormSubmit pendingLabel={t('submitting')} successLabel={t('submitted')}>
          {t('submit')}
        </FormSubmit>
      </Form>

      <p className="text-subtle text-xs">
        {t('expires', {
          date: format.dateTime(new Date(invite.expiresAt), {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            timeZone: APP_TIME_ZONE,
          }),
        })}
      </p>
    </AuthLayout>
  );
}
