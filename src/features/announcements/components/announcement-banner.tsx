'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Button, toast } from '@kineticui/ui';
import { MegaphoneIcon, XIcon } from '@kineticui/icons';
import { ROUTES } from '@/shared/constants/routes';
import { useBanner, useCloseBanner, useConfirmAnnouncement } from '../hooks/use-announcements';
import { firstLine } from '../utils/announcements.utils';

/** On top of Home: the newest pinned announcement meant for you, until you confirm or close it. */
export function AnnouncementBanner() {
  const t = useTranslations('announcements');
  const banner = useBanner();
  const confirm = useConfirmAnnouncement();
  const close = useCloseBanner();
  const item = banner.data?.banner;
  if (!item) return null;

  return (
    <section
      aria-label={t('bannerLabel')}
      className="from-accent-soft to-surface border-accent/40 flex flex-wrap items-center gap-4 rounded-2xl border bg-gradient-to-r px-4 py-3.5"
    >
      <span className="bg-accent text-accent-foreground flex size-9 shrink-0 items-center justify-center rounded-xl">
        <MegaphoneIcon size={18} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-semibold">{item.title}</span>
        <span className="text-muted truncate text-sm">{firstLine(item.body)}</span>
      </div>
      <Button asChild variant="outline" size="sm">
        <Link href={ROUTES.announcement(item.id)}>{t('read')}</Link>
      </Button>
      {item.needsAck ? (
        <Button
          size="sm"
          disabled={confirm.isPending}
          onClick={async () => {
            const result = await confirm.mutateAsync(item.id);
            if (result.ok) toast.success(t('confirmedToast'));
          }}
        >
          {t('gotIt')}
        </Button>
      ) : (
        <Button
          variant="ghost"
          size="sm"
          aria-label={t('closeBanner')}
          onClick={() => close.mutate(item.id)}
        >
          <XIcon size={15} />
        </Button>
      )}
    </section>
  );
}
