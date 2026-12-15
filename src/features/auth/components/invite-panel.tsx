import { useFormatter, useTranslations } from 'next-intl';
import { AtriumMark } from '@/shared/components/layout/atrium-mark';
import { DATE_ONLY_TIME_ZONE, parseDateOnly } from '@/shared/utils/date.utils';
import type { InviteSummary } from '../schemas/accept-invite.schema';

/** The accept page's left side: the new joiner's first day, so they know the invite is real. */
export function InvitePanel({ invite }: { invite: InviteSummary }) {
  const t = useTranslations();
  const format = useFormatter();

  const rows = [
    { label: t('acceptInvite.role'), value: invite.title },
    { label: t('acceptInvite.team'), value: `${invite.department} · ${invite.location}` },
    ...(invite.managerName
      ? [{ label: t('acceptInvite.manager'), value: invite.managerName }]
      : []),
    {
      label: t('acceptInvite.starts'),
      value: format.dateTime(parseDateOnly(invite.joinDate), {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: DATE_ONLY_TIME_ZONE,
      }),
    },
  ];

  return (
    <aside className="border-border bg-surface relative hidden flex-col justify-between overflow-hidden border-r p-10 lg:flex">
      <div className="flex items-center gap-3">
        <AtriumMark />
        <span className="font-display text-lg font-semibold">{t('app.name')}</span>
      </div>
      <div className="flex max-w-md flex-col gap-6">
        <h2 className="font-display text-4xl font-semibold tracking-tight">
          {t('acceptInvite.welcome')}
        </h2>
        <section className="border-border bg-background/60 flex flex-col gap-3 rounded-2xl border p-5">
          <h3 className="text-subtle text-xs font-medium tracking-wide uppercase">
            {t('acceptInvite.firstDay')}
          </h3>
          <dl className="grid grid-cols-[96px_minmax(0,1fr)] gap-x-4 gap-y-2.5 text-sm">
            {rows.map((row) => (
              <div key={row.label} className="contents">
                <dt className="text-muted">{row.label}</dt>
                <dd className="font-medium">{row.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
      <span />
    </aside>
  );
}
