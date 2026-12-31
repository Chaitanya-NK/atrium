'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Button, EmptyState, Skeleton } from '@kineticui/ui';
import { ClipboardListIcon, SettingsIcon } from '@kineticui/icons';
import { ROUTES } from '@/shared/constants/routes';
import { AnswerPanel } from '../components/answer-panel';
import { SurveyCard } from '../components/survey-card';
import { useMySurveys } from '../hooks/use-surveys';

export function SurveysScreen() {
  const t = useTranslations('surveys');
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const list = useMySurveys();
  const items = list.data?.surveys ?? [];
  const waiting = items.filter((s) => s.open && !s.answered);
  const done = items.filter((s) => !(s.open && !s.answered));
  const selected = items.find((s) => s.roundId === params.get('round')) ?? items[0] ?? null;
  const pick = (roundId: string) =>
    router.replace(`${pathname}?round=${roundId}`, { scroll: false });

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-7 py-6">
      <header className="flex flex-wrap items-end gap-4">
        <div className="min-w-[280px] flex-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
          <p className="text-muted mt-1">{t('subtitle')}</p>
        </div>
        {list.data?.canManage ? (
          <Button asChild variant="outline">
            <Link href={ROUTES.surveysManage}>
              <SettingsIcon size={15} aria-hidden /> {t('manageButton')}
            </Link>
          </Button>
        ) : null}
      </header>
      {list.isPending ? (
        <Skeleton className="h-[420px] rounded-2xl" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<ClipboardListIcon />}
          title={t('emptyTitle')}
          description={t('emptyHint')}
        />
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
          <div className="flex flex-col gap-2.5">
            {waiting.length > 0 ? (
              <span className="text-subtle font-mono text-[10px] tracking-widest uppercase">
                {t('waiting')}
              </span>
            ) : null}
            {waiting.map((s) => (
              <SurveyCard
                key={s.roundId}
                item={s}
                selected={s.roundId === selected?.roundId}
                onSelect={() => pick(s.roundId)}
              />
            ))}
            {done.length > 0 ? (
              <span className="text-subtle mt-2 font-mono text-[10px] tracking-widest uppercase">
                {t('done')}
              </span>
            ) : null}
            {done.map((s) => (
              <SurveyCard
                key={s.roundId}
                item={s}
                selected={s.roundId === selected?.roundId}
                onSelect={() => pick(s.roundId)}
              />
            ))}
          </div>
          {selected ? <AnswerPanel key={selected.roundId} item={selected} /> : null}
        </div>
      )}
    </div>
  );
}
