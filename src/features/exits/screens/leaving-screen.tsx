'use client';

import { useTranslations } from 'next-intl';
import { Badge, EmptyState, Skeleton } from '@kineticui/ui';
import { LogOutIcon } from '@kineticui/icons';
import { addDaysToDateOnly } from '@/shared/utils/date.utils';
import { letterDate } from '@/shared/utils/letters';
import { LETTER_KINDS } from '../constants/exits.constants';
import { ContactEmailField } from '../components/contact-email-field';
import { InterviewForm } from '../components/interview-form';
import { useMyExit } from '../hooks/use-exits';
import { useMyInterview } from '../hooks/use-interviews';
import type { MyExit } from '../schemas/exits.schema';

/** A leaver's "Before you go": where their letters go, and what happens on the day. */
export function LeavingScreen() {
  const t = useTranslations('exits.leaving');
  const mine = useMyExit();
  return (
    <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-5 px-7 py-6">
      {mine.isPending ? (
        <Skeleton className="h-96 rounded-2xl" />
      ) : mine.isError || !mine.data.exit ? (
        <EmptyState icon={<LogOutIcon />} title={t('noneTitle')} description={t('noneBody')} />
      ) : (
        <LeavingBody exit={mine.data.exit} />
      )}
    </div>
  );
}

function LeavingBody({ exit }: { exit: MyExit }) {
  const t = useTranslations('exits.leaving');
  const tk = useTranslations('exits.kinds');
  const lastDay = letterDate(exit.lastDay);
  const closes = letterDate(addDaysToDateOnly(exit.lastDay, 1));
  const interview = useMyInterview();
  return (
    <>
      <header>
        <h1 className="font-display text-3xl font-semibold tracking-tight">{t('title')}</h1>
        <p className="text-muted mt-1">{t('subtitle', { date: lastDay })}</p>
      </header>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-5">
          <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
            <h2 className="font-medium">{t('emailTitle')}</h2>
            <p className="text-muted text-sm leading-relaxed">{t('emailBody')}</p>
            <ContactEmailField
              key={exit.personalEmail ?? ''}
              employeeId={exit.employeeId}
              value={exit.personalEmail}
              hint={t('emailHint')}
            />
          </section>
          {interview.isPending ? (
            <Skeleton className="h-96 rounded-2xl" />
          ) : interview.data?.leaving ? (
            <InterviewForm interview={interview.data.leaving.interview} />
          ) : null}
        </div>
        <aside className="flex flex-col gap-5">
          <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
            <h2 className="font-medium">{t('lettersTitle')}</h2>
            <ul className="flex flex-col gap-2.5">
              {LETTER_KINDS.map((k) => {
                const s = exit[k];
                return (
                  <li key={k} className="flex items-center gap-3 text-sm">
                    <span className="bg-surface-raised text-muted flex size-8 shrink-0 items-center justify-center rounded-lg font-mono text-[10px] font-semibold">
                      PDF
                    </span>
                    <span className="flex-1">{tk(k)}</span>
                    <Badge variant={s.sent ? 'success' : s.approved ? 'info' : 'neutral'} size="sm">
                      {s.sent ? t('sent') : s.approved ? t('ready') : t('preparing')}
                    </Badge>
                  </li>
                );
              })}
            </ul>
            <p className="text-muted text-sm leading-relaxed">{t('lettersBody')}</p>
          </section>
          <section className="border-border bg-surface flex flex-col gap-3 rounded-2xl border p-5">
            <h2 className="font-medium">{t('dayTitle')}</h2>
            <ul className="flex flex-col gap-2.5 text-sm">
              <li className="flex gap-3">
                <span className="text-subtle w-28 shrink-0 font-mono text-xs leading-5">
                  {lastDay}
                </span>
                <span>{t('dayLetters')}</span>
              </li>
              <li className="flex gap-3">
                <span className="text-subtle w-28 shrink-0 font-mono text-xs leading-5">
                  {closes}
                </span>
                <span>{t('dayCloses')}</span>
              </li>
            </ul>
          </section>
        </aside>
      </div>
    </>
  );
}
