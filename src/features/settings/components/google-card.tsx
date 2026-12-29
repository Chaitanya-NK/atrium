'use client';

import { useTranslations } from 'next-intl';
import { Button, ConfirmDialog, toast } from '@kineticui/ui';
import { GoogleLogo } from '@/shared/icons/brands/brand-logos';
import { GOOGLE_LINK_URL } from '../constants/settings.constants';
import { useUnlinkGoogle } from '../hooks/use-settings';

/** Sign in with Google: link it (a round trip to Google) or turn it off. */
export function GoogleCard({
  linked,
  email,
  hasPassword,
}: {
  linked: boolean;
  email: string;
  hasPassword: boolean;
}) {
  const t = useTranslations('settings.google');
  const unlink = useUnlinkGoogle();

  return (
    <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
      <h2 className="font-display text-lg font-semibold">{t('title')}</h2>
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white">
          <GoogleLogo width={20} height={20} aria-hidden />
        </span>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="text-sm font-medium">{linked ? t('linked') : t('notLinked')}</span>
          <span className="text-muted truncate text-xs">
            {linked ? t('linkedAs', { email }) : t('linkHint', { email })}
          </span>
        </div>
        {linked ? (
          hasPassword ? (
            <ConfirmDialog
              trigger={
                <Button variant="outline" size="sm">
                  {t('unlink')}
                </Button>
              }
              title={t('unlinkTitle')}
              description={t('unlinkBody')}
              confirmLabel={t('unlink')}
              onConfirm={async () => {
                const result = await unlink.mutateAsync();
                if (result.ok) toast.success(t('unlinked'));
                else toast.error(t('failed'));
              }}
            />
          ) : (
            <span className="text-subtle max-w-40 text-right text-xs">{t('needsPassword')}</span>
          )
        ) : (
          <Button asChild variant="outline" size="sm">
            {/* A full page load: the server sends the browser on to Google. */}
            <a href={GOOGLE_LINK_URL}>{t('link')}</a>
          </Button>
        )}
      </div>
    </section>
  );
}
