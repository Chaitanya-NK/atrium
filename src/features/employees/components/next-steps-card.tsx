import { useTranslations } from 'next-intl';
import { INVITE_TTL_DAYS } from '@/shared/constants/auth.constants';

/** The side panel of Add employee: what saving will do, which changes with "Send the invite now". */
export function NextStepsCard({ sendInvite }: { sendInvite: boolean }) {
  const t = useTranslations('employees.form');

  const steps = [
    { title: t('next.created'), body: t('next.createdBody') },
    sendInvite
      ? { title: t('next.sent'), body: t('next.sentBody', { days: INVITE_TTL_DAYS }) }
      : { title: t('next.notSent'), body: t('next.notSentBody') },
    { title: t('next.setup'), body: t('next.setupBody') },
    { title: t('next.joins'), body: t('next.joinsBody') },
  ];

  return (
    <aside className="flex flex-col gap-4">
      <section className="border-border bg-surface flex flex-col gap-4 rounded-2xl border p-5">
        <h2 className="text-sm font-semibold">{t('next.title')}</h2>
        <ol className="flex flex-col gap-4">
          {steps.map((step, i) => (
            <li key={step.title} className="flex gap-3">
              <span className="bg-accent/15 text-accent flex size-6 flex-none items-center justify-center rounded-full text-xs font-semibold">
                {i + 1}
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-medium">{step.title}</span>
                <span className="text-muted block text-[13px]">{step.body}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>
      <section className="border-border flex flex-col gap-2 rounded-2xl border p-5">
        <h2 className="text-sm font-semibold">{t('rules.title')}</h2>
        <p className="text-muted text-[13px]">{t('rules.body')}</p>
      </section>
    </aside>
  );
}
